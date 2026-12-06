import Link from "next/link";

const CARDS = [
  {
    href: "/tools/bingo",
    color: "var(--chart-3)",
    icon: "🎱",
    title: "Social Bingo",
    desc: "Upload Google Forms responses → generate a printable bingo card in seconds",
  },
  {
    href: "/tools/music-quiz",
    color: "var(--chart-4)",
    icon: "🎵",
    title: "Music & Movie Quiz",
    desc: "Play songs & trailers anonymously — group guesses, then reveal whose they are",
  },
  {
    href: "/tools/table-tennis",
    color: "var(--chart-1)",
    icon: "🏓",
    title: "Table Tennis Tournament",
    desc: "32-player single elimination — enter scores, track winners, see the champion",
  },
  {
    href: "/tools/nicknames",
    color: "var(--chart-6)",
    icon: "🏷️",
    title: "Nicknames",
    desc: "Enter participant names → generates a printable two-column nickname list",
  },
  {
    href: "/tools/parameter-picker",
    color: "var(--chart-2)",
    icon: "🃏",
    title: "Parameter Picker",
    desc: "2 sets of 5 numbered cards — input words, click numbers to reveal them",
  },
];

export default function ToolsPage() {
  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="templates-header">
        <h2>Templates & Tools</h2>
      </div>
      <div className="template-cards">
        {CARDS.map((c) => (
          <Link key={c.href} href={c.href} className="template-card" style={{ "--card-color": c.color } as React.CSSProperties}>
            <div className="t-icon">{c.icon}</div>
            <h3>{c.title}</h3>
            <p>{c.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
