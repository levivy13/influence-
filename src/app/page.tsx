import { redirect } from "next/navigation";

// La page d'accueil "/" renvoie directement vers le profil.
export default function Home() {
  redirect("/profil");
}
