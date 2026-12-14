import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import QRCode from "qrcode";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PlayerList } from "../components/PlayerList";
import { navigate } from "../lib/route";
import { errorMessage, getHostKey, joinUrl } from "../lib/session";

export function HostLobby({ code }: { code: string }) {
  const hostKey = getHostKey(code) ?? "";
  const isHost = useQuery(api.rooms.checkHost, { code, hostKey });
  const players = useQuery(api.players.list, { code, hostKey });
  const kick = useMutation(api.rooms.kick);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = joinUrl(code);

  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#161616", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  if (isHost === undefined) return <p className="mute">불러오는 중… Loading</p>;
  if (!isHost) {
    return (
      <div className="stack">
        <h2>이 방의 조장이 아니에요</h2>
        <p>This phone isn't the host of room {code}. Only the phone that created the room can run it.</p>
        <button className="btn" onClick={() => navigate(`?room=${code}`)}>Join as a player</button>
        <button className="btn secondary" onClick={() => navigate("")}>Home</button>
      </div>
    );
  }

  async function onKick(playerId: Id<"players">, nickname: string) {
    setError(null);
    try {
      await kick({ code, hostKey, playerId });
    } catch (e) {
      setError(`Couldn't remove ${nickname}: ${errorMessage(e)}`);
    }
  }

  const count = players?.length ?? 0;

  return (
    <>
      <div className="topbar">
        <span>조장 · Host</span>
        <span className="tag" style={{ alignSelf: "center" }}>{count} / 12</span>
      </div>

      <div className="card lemon stack tilt-l" style={{ alignItems: "center" }}>
        <small style={{ color: "var(--ink)" }}>Scan to join · QR 찍고 들어와!</small>
        {qr ? <img className="qr" src={qr} alt={`QR code for ${url}`} /> : <div className="qr" style={{ aspectRatio: "1" }} />}
        <div className="roomcode" aria-label={`Room code ${code.split("").join(" ")}`}>{code}</div>
        <small style={{ color: "var(--ink)", wordBreak: "break-all", textAlign: "center" }}>{url}</small>
      </div>

      <h3>들어온 친구들 · Players</h3>
      {players === undefined ? <p className="mute">Loading…</p> : <PlayerList players={players} onKick={onKick} />}
      {error && <p className="error">{error}</p>}

      <div className="spacer" />
      <p className="mute" style={{ textAlign: "center" }}>
        Profiles come next. Once everyone's in, you'll start the TMI form from here.
      </p>
    </>
  );
}
