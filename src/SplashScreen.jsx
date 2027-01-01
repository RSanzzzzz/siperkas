import { useEffect } from "react";
import "./SplashScreen.css";

export default function SplashScreen({ onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="splash">
      <img src="/splash_logo.png" alt="SIPERKAS" />
      <h1>SIPERKAS</h1>
    </div>
  );
}