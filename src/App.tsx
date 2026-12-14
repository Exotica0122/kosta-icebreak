import { useRoute } from "./lib/route";
import { Home } from "./screens/Home";
import { HostLobby } from "./screens/HostLobby";
import { PlayerRoom } from "./screens/PlayerRoom";

export default function App() {
  const route = useRoute();
  if (route.name === "host") return <HostLobby key={route.code} code={route.code} />;
  if (route.name === "room") return <PlayerRoom key={route.code} code={route.code} />;
  return <Home />;
}
