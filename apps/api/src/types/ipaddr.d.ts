declare module 'ipaddr.js' {
  interface ProcessedAddress {
    range(): string;
  }

  const ipaddr: {
    process(input: string): ProcessedAddress;
  };

  export default ipaddr;
}
