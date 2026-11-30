import { useEffect, useState } from "react";
function currentRoute() {
  const raw = window.location.hash.slice(1) || "/";
  const [pathname, search = ""] = raw.split("?");
  return {
    pathname: pathname.startsWith("/") ? pathname : "/",
    params: new URLSearchParams(search),
  };
}
export function useRoute() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}
