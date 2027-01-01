import { useEffect, useState } from "react";
import { isSoundOn, onSoundChange, setSoundOn } from "../lib/audio";

/* زرار الصوت: الموقع بيبدأ صامت، ومفيش أي صوت غير لما تفعّليه بنفسك */
export default function MusicToggle() {
  const [on, setOn] = useState(isSoundOn());

  useEffect(() => onSoundChange(setOn), []);

  return (
    <button
      type="button"
      className={`sound-toggle ${on ? "is-on" : ""}`}
      onClick={() => setSoundOn(!on)}
      aria-pressed={on}
      aria-label={on ? "إيقاف الصوت" : "تشغيل الصوت"}
      title={on ? "إيقاف الصوت" : "تشغيل الصوت"}
    >
      <span className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="sound-label">{on ? "الصوت شغال" : "الصوت متقفل"}</span>
    </button>
  );
}
