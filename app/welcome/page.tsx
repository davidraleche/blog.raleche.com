import { permanentRedirect } from "next/navigation";

/** The splash started here as a proposal; it is now the homepage. */
export default function Welcome() {
  permanentRedirect("/");
}
