import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "host"; code: string }
  | { name: "room"; code: string };

function parse(): Route {
  const params = new URLSearchParams(location.search);
  const host = params.get("host");
  if (host) return { name: "host", code: host.toUpperCase() };
  const room = params.get("room");
  if (room) return { name: "room", code: room.toUpperCase() };
  return { name: "home" };
}

export function navigate(search: string) {
  history.pushState(null, "", search || "/");
  dispatchEvent(new PopStateEvent("popstate"));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onPop = () => setRoute(parse());
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  return route;
}
