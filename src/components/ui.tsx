import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";

/* يعرف إمتى العنصر ظهر في الشاشة */
export function useInView<T extends HTMLElement>(threshold = 0.25, once = true) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once]);
  return { ref, inView };
}

/* عنصر بيظهر بحركة ناعمة لما يدخل الشاشة */
export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "p" | "span";
}) {
  const { ref, inView } = useInView<HTMLDivElement>(0.2);
  const Comp = Tag as "div";
  return (
    <Comp
      ref={ref}
      className={`reveal ${inView ? "is-in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Comp>
  );
}

/* كلمات بتظهر واحدة واحدة (animated text reveal) */
export function WordReveal({
  text,
  className = "",
  baseDelay = 0,
  step = 70,
  style,
}: {
  text: string;
  className?: string;
  baseDelay?: number;
  step?: number;
  style?: CSSProperties;
}) {
  const { ref, inView } = useInView<HTMLSpanElement>(0.3);
  const words = text.split(" ");
  return (
    <span ref={ref} className={`word-reveal ${inView ? "is-in" : ""} ${className}`} style={style}>
      {words.map((w, i) => (
        <span key={i} className="word-wrap">
          <span className="word" style={{ transitionDelay: `${baseDelay + i * step}ms` }}>
            {w}
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}
