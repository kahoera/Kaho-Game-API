import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { sendError } from '../lib/errors.js';
async function audit(actorId:string, action:string, targetType:string, targetId:string|null, detail?:string) {
  await prisma.adminAuditLog.create({data:{actorId,action,targetType,targetId,detail}});
}
export async function registerAdminRoutes(app:FastifyInstance) {
  app.get('/admin/overview',{preHandler:app.requireAdmin},async()=>{
    const today=new Date(); today.setHours(0,0,0,0);
    const [users,activeKeys,requests,todayRequests,failedRequests,recentRequests,popularPaths,latency]=await Promise.all([
      prisma.user.count(),prisma.apiKey.count({where:{revokedAt:null}}),prisma.apiRequest.count(),
      prisma.apiRequest.count({where:{createdAt:{gte:today}}}),prisma.apiRequest.count({where:{statusCode:{gte:400}}}),
      prisma.apiRequest.findMany({orderBy:{createdAt:'desc'},take:15,select:{id:true,method:true,path:true,statusCode:true,durationMs:true,createdAt:true,user:{select:{name:true,email:true}},apiKey:{select:{name:true,prefix:true}}}}),
      prisma.apiRequest.groupBy({by:['path'],_count:{path:true},orderBy:{_count:{path:'desc'}},take:6}),
      prisma.apiRequest.aggregate({_avg:{durationMs:true}})
    ]);
    return {success:true,data:{users,activeKeys,requests,todayRequests,failedRequests,averageLatency:Math.round(latency._avg.durationMs??0),recentRequests,popularPaths:popularPaths.map(x=>({path:x.path,count:x._count.path}))}};
  });
  app.get('/admin/users',{preHandler:app.requireAdmin},async()=>{
    const data=await prisma.user.findMany({orderBy:{createdAt:'desc'},take:200,select:{id:true,email:true,name:true,role:true,isDisabled:true,createdAt:true,_count:{select:{apiKeys:true,requests:true}}}});
    return {success:true,data};
  });
  app.patch('/admin/users/:id',{preHandler:app.requireAdmin},async(req,reply)=>{
    const {id}=req.params as {id:string};
    const parsed=z.object({isDisabled:z.boolean().optional(),dailyLimit:z.number().int().min(100).max(1000000).optional(),role:z.enum(['USER','ADMIN']).optional()}).refine(v=>Object.keys(v).length>0).safeParse(req.body);
    if(!parsed.success)return sendError(reply,400,'VALIDATION_ERROR','Invalid user update.');
    const user=await prisma.user.findUnique({where:{id}}); if(!user)return sendError(reply,404,'USER_NOT_FOUND','User not found.');
    const actor=req.authUser!.id;
    if(user.id===actor&&(parsed.data.isDisabled===true||parsed.data.role==='USER'))return sendError(reply,400,'CANNOT_CHANGE_SELF','You cannot disable or demote your own admin account.');
    if(parsed.data.role==='USER'&&user.role==='ADMIN'&&await prisma.user.count({where:{role:'ADMIN',isDisabled:false}})<=1)return sendError(reply,409,'LAST_ADMIN','The last active administrator cannot be demoted.');
    if(parsed.data.isDisabled!==undefined)await prisma.user.update({where:{id},data:{isDisabled:parsed.data.isDisabled}});
    if(parsed.data.role!==undefined)await prisma.user.update({where:{id},data:{role:parsed.data.role}});
    if(parsed.data.dailyLimit!==undefined)await prisma.apiKey.updateMany({where:{userId:id,revokedAt:null},data:{dailyLimit:parsed.data.dailyLimit}});
    await audit(actor,'USER_UPDATED','USER',id,JSON.stringify(parsed.data)); return {success:true};
  });
  app.get('/admin/keys',{preHandler:app.requireAdmin},async()=>{
    const data=await prisma.apiKey.findMany({orderBy:{createdAt:'desc'},take:250,select:{id:true,name:true,prefix:true,dailyLimit:true,lastUsedAt:true,revokedAt:true,createdAt:true,user:{select:{id:true,name:true,email:true,isDisabled:true}},_count:{select:{requests:true}}}});
    return {success:true,data};
  });
  app.patch('/admin/keys/:id',{preHandler:app.requireAdmin},async(req,reply)=>{
    const {id}=req.params as {id:string}; const p=z.object({revoked:z.boolean().optional(),dailyLimit:z.number().int().min(100).max(1000000).optional()}).refine(v=>Object.keys(v).length>0).safeParse(req.body);
    if(!p.success)return sendError(reply,400,'VALIDATION_ERROR','Invalid API key update.');
    const key=await prisma.apiKey.findUnique({where:{id}}); if(!key)return sendError(reply,404,'KEY_NOT_FOUND','API key not found.');
    await prisma.apiKey.update({where:{id},data:{...(p.data.revoked?{revokedAt:new Date()}:{}),...(p.data.dailyLimit?{dailyLimit:p.data.dailyLimit}:{})}});
    await audit(req.authUser!.id,p.data.revoked?'API_KEY_REVOKED':'API_KEY_UPDATED','API_KEY',id); return {success:true};
  });
  app.get('/admin/requests',{preHandler:app.requireAdmin},async(req)=>{
    const q=(req.query as {q?:string}).q; const where=q?{OR:[{path:{contains:q,mode:'insensitive' as const}},{method:{contains:q,mode:'insensitive' as const}}]}:{};
    const [requests,total]=await Promise.all([prisma.apiRequest.findMany({where,orderBy:{createdAt:'desc'},take:250,select:{id:true,method:true,path:true,statusCode:true,durationMs:true,createdAt:true,user:{select:{name:true,email:true}},apiKey:{select:{name:true,prefix:true}}}}),prisma.apiRequest.count({where})]);
    return {success:true,data:{requests,total}};
  });
  app.get('/admin/audit',{preHandler:app.requireAdmin},async()=>{
    const data=await prisma.adminAuditLog.findMany({orderBy:{createdAt:'desc'},take:200,include:{actor:{select:{name:true,email:true}}}});
    return {success:true,data};
  });
  app.get('/admin/system',{preHandler:app.requireAdmin},async()=>{
    const started=Date.now(); let database='unavailable';
    try{await prisma.$queryRawUnsafe('SELECT 1');database='connected';}catch{}
    const m=process.memoryUsage();
    return {success:true,data:{api:'online',database,databaseLatencyMs:database==='connected'?Date.now()-started:null,node:process.version,memory:{heapUsed:Math.round(m.heapUsed/1048576),heapTotal:Math.round(m.heapTotal/1048576),rss:Math.round(m.rss/1048576)},checkedAt:new Date().toISOString()}};
  });
  app.get('/admin/settings',{preHandler:app.requireAdmin},async()=>{
    const rows=await prisma.platformSetting.findMany(); const v=Object.fromEntries(rows.map(x=>[x.key,x.value]));
    return {success:true,data:{maintenanceMode:v.maintenanceMode==='true',defaultDailyLimit:Number(v.defaultDailyLimit||1000)}};
  });
  app.put('/admin/settings',{preHandler:app.requireAdmin},async(req,reply)=>{
    const p=z.object({maintenanceMode:z.boolean(),defaultDailyLimit:z.number().int().min(100).max(1000000)}).safeParse(req.body);
    if(!p.success)return sendError(reply,400,'VALIDATION_ERROR','Invalid platform settings.');
    await prisma.$transaction([
      prisma.platformSetting.upsert({where:{key:'maintenanceMode'},create:{key:'maintenanceMode',value:String(p.data.maintenanceMode)},update:{value:String(p.data.maintenanceMode)}}),
      prisma.platformSetting.upsert({where:{key:'defaultDailyLimit'},create:{key:'defaultDailyLimit',value:String(p.data.defaultDailyLimit)},update:{value:String(p.data.defaultDailyLimit)}}),
      prisma.apiKey.updateMany({where:{revokedAt:null},data:{dailyLimit:p.data.defaultDailyLimit}})
    ]);
    await audit(req.authUser!.id,'PLATFORM_SETTINGS_UPDATED','SETTINGS',null,JSON.stringify(p.data)); return {success:true};
  });
  app.get('/admin/announcements',{preHandler:app.requireAdmin},async()=>{
    const data=await prisma.announcement.findMany({orderBy:{createdAt:'desc'},take:50}); return {success:true,data};
  });
  app.post('/admin/announcements',{preHandler:app.requireAdmin},async(req,reply)=>{
    const p=z.object({title:z.string().trim().min(3).max(100),message:z.string().trim().min(5).max(2000),active:z.boolean().default(true)}).safeParse(req.body);
    if(!p.success)return sendError(reply,400,'VALIDATION_ERROR','Enter an announcement title and message.');
    const data=await prisma.announcement.create({data:p.data}); await audit(req.authUser!.id,'ANNOUNCEMENT_CREATED','ANNOUNCEMENT',data.id);
    return reply.code(201).send({success:true,data});
  });
  app.patch('/admin/announcements/:id',{preHandler:app.requireAdmin},async(req,reply)=>{
    const {id}=req.params as {id:string}; const p=z.object({active:z.boolean().optional(),title:z.string().trim().min(3).max(100).optional(),message:z.string().trim().min(5).max(2000).optional()}).refine(v=>Object.keys(v).length>0).safeParse(req.body);
    if(!p.success)return sendError(reply,400,'VALIDATION_ERROR','Invalid announcement update.');
    const result=await prisma.announcement.updateMany({where:{id},data:p.data}); if(!result.count)return sendError(reply,404,'ANNOUNCEMENT_NOT_FOUND','Announcement not found.');
    await audit(req.authUser!.id,'ANNOUNCEMENT_UPDATED','ANNOUNCEMENT',id); return {success:true};
  });
  app.delete('/admin/announcements/:id',{preHandler:app.requireAdmin},async(req,reply)=>{
    const {id}=req.params as {id:string}; const result=await prisma.announcement.deleteMany({where:{id}}); if(!result.count)return sendError(reply,404,'ANNOUNCEMENT_NOT_FOUND','Announcement not found.');
    await audit(req.authUser!.id,'ANNOUNCEMENT_DELETED','ANNOUNCEMENT',id); return {success:true};
  });
}