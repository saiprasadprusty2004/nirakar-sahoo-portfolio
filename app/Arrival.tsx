import { Mark } from "./Header";

function Curtain() {
  return (
    <div className="wing">
      <div className="silk backFold" />
      <div className="silk middleFold" />
      <div className="silk leadingFold" />
    </div>
  );
}

export default function Arrival() {
  return (
    <div className="arrival" aria-hidden="true">
      <canvas id="silk-canvas" />
      <video
        id="silk-film"
        muted
        playsInline
        preload="none"
        suppressHydrationWarning
      />
      <Curtain />
      <Curtain />
      <div className="signature">
        <Mark />
        <span>Nirakar Sahoo</span>
      </div>
    </div>
  );
}
