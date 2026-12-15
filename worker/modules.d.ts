// Wrangler bundles these files into the Worker as strings.
declare module "*.txt" {
  const content: string;
  export default content;
}
declare module "*.html" {
  const content: string;
  export default content;
}
