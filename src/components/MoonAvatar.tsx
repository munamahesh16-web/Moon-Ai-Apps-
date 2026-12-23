import { useState } from "react";
import { Moon } from "lucide-react";
import { MOON_AVATAR_URL, PersonalityMode } from "../types/moon";

interface MoonAvatarProps {
  mode: PersonalityMode;
  state?: "idle" | "listening" | "thinking" | "speaking";
  size?: "sm" | "md" | "lg";
  reducedMotion?: boolean;
}

const MODE_GLOW: Record<PersonalityMode, string> = {
  girlfriend: "from-[#F472B6]/45 via-[#A78BFA]/35 to-[#7C9CFF]/35",
  assistant: "from-[#7C9CFF]/45 via-[#A78BFA]/30 to-[#38BDF8]/30",
  jarvis: "from-[#60A5FA]/50 via-[#7C9CFF]/40 to-[#A78BFA]/35",
};

const SIZE_MAP = {
  sm: "w-14 h-14",
  md: "w-32 h-32",
  lg: "w-56 h-56 sm:w-64 sm:h-64",
};

export function MoonAvatar({ mode, state = "idle", size = "lg", reducedMotion = false }: MoonAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const activeRing = state === "listening" || state === "speaking" || state === "thinking";
  const ringSpeed = state === "listening" || state === "speaking" ? "opacity-90" : "opacity-45";

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${SIZE_MAP[size]}`}>
      {/* Soft lunar aura */}
      <div
        className={`absolute inset-[-14%] rounded-full bg-gradient-to-tr ${MODE_GLOW[mode]} blur-2xl transition-opacity duration-500 ${
          activeRing ? "opacity-90" : "opacity-55"
        } ${!reducedMotion ? "animate-moon-aura" : ""}`}
        aria-hidden="true"
      />

      {/* Outer orbital ring */}
      {size !== "sm" && (
        <div
          className={`absolute inset-[-8%] rounded-full border border-[#BAC6FF]/20 ${ringSpeed} ${
            !reducedMotion ? "animate-moon-orbit" : ""
          }`}
          aria-hidden="true"
        >
          <span
            className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
            style={{
              backgroundColor:
                mode === "girlfriend" ? "#F472B6" : mode === "jarvis" ? "#60A5FA" : "#A78BFA",
            }}
          />
        </div>
      )}

      {/* Secondary tilted orbital ring */}
      {size === "lg" && (
        <div
          className={`absolute inset-[-15%] rounded-full border border-[#F472B6]/15 ${
            !reducedMotion ? "animate-moon-orbit-reverse" : ""
          }`}
          aria-hidden="true"
        >
          <span className="absolute -bottom-1 right-1/4 w-1.5 h-1.5 rounded-full bg-[#7C9CFF]/80" />
        </div>
      )}

      {/* Portrait frame */}
      <div
        className={`relative w-full h-full rounded-full overflow-hidden border border-[#BAC6FF]/30 bg-[#0E1122] shadow-2xl ${
          !reducedMotion && size !== "sm" ? "animate-moon-float" : ""
        }`}
      >
        {!imgFailed ? (
          <img
            src={MOON_AVATAR_URL}
            alt="YOUR MOON AI companion avatar"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1B1F42] via-[#131733] to-[#26183A]">
            <Moon className="w-1/2 h-1/2 text-[#A78BFA]" />
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#070812]/35 via-transparent to-transparent pointer-events-none"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
