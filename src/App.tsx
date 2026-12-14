import { useRoute } from "./lib/route";
import { useLang } from "./lib/lang";
import { ConnectionBanner } from "./components/chrome";
import { Home } from "./screens/Home";
import { HostRoom } from "./screens/HostRoom";
import { PlayerRoom } from "./screens/PlayerRoom";

export default function App() {
  const route = useRoute();
  useLang();
  return (
    <>
      <ConnectionBanner />
      {route.name === "host" ? (
        <HostRoom key={route.code} code={route.code} />
      ) : route.name === "room" ? (
        <PlayerRoom key={route.code} code={route.code} />
      ) : (
        <Home />
      )}
    </>
  );
}
