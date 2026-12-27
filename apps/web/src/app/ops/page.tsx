import { redirect } from "next/navigation";

/** The ops console defaults to the worker list. */
export default function OpsIndexPage(): never {
  redirect("/ops/workers");
}
