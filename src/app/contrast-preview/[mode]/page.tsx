export { default } from "../page";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ mode: "light" }, { mode: "dark" }];
}
