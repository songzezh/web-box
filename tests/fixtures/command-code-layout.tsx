/** Manual browser fixture; no production route / 浏览器手动验证页，不注册生产路由。 */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CommandCode } from "../../src/components/ui/CommandCode";
import "../../src/i18n";
import "../../src/index.css";
import "../../src/features/command-cheatsheet/commands.css";

const samples = [
  "git status",
  "docker ps -a",
  'git commit -m "Update command components"',
  "magick input.jpg -resize 1920x1080 -quality 90 output.jpg",
  'git add .\ngit commit -m "Update components"\ngit push origin main',
];

export default function Preview() {
  const [fail, setFail] = useState(false);
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState("");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (code: string) => {
        if (fail) throw Error("Simulated denial");
        setCopied(code);
      },
    },
  });
  return (
    <main style={{ maxWidth: 680, padding: 16, margin: "auto" }}>
      <h1>CommandCode layout checks</h1>
      <label>
        <input
          type="checkbox"
          checked={dark}
          onChange={(event) => {
            setDark(event.target.checked);
            document.documentElement.dataset.theme = event.target.checked
              ? "dark"
              : "light";
          }}
        />
        Dark theme
      </label>
      <label>
        <input
          type="checkbox"
          checked={fail}
          onChange={(event) => setFail(event.target.checked)}
        />
        Simulate copy failure
      </label>
      <output aria-label="Copied source">{copied}</output>
      <div className="command-sheet">
        {samples.map((code, index) => (
          <article className="command-row" key={code}>
            <h2>Sample {index + 1}</h2>
            <div className="command-row-body">
              <CommandCode code={code} size="md" />
            </div>
          </article>
        ))}
        <h2>Small type</h2><CommandCode code={samples[0]} size="sm" />
      <h2>Large type</h2><CommandCode code={samples[0]} size="lg" />
      <h2>No highlighting</h2>
        <CommandCode code={samples[0]} highlight={false} size="md" />
        <h2>No copy button</h2>
        <CommandCode code={samples[2]} copyable={false} size="md" />
        <h2>Wrapping</h2>
        <CommandCode code={samples[3]} wrap size="md" />
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Preview />);
