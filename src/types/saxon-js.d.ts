declare module "saxon-js" {
  interface SaxonTransformResult {
    principalResult: string;
  }
  const SaxonJS: {
    transform(options: Record<string, unknown>, sync: "async"): Promise<SaxonTransformResult>;
  };
  export default SaxonJS;
}
