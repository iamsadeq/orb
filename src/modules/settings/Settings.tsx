import { useContext, useEffect, useState, type ReactNode } from "react";
import { Choices } from "../../core/DayScreen";
import { PageHead } from "../../core/PageHead";
import { useAction, useBackend } from "../../core/backend";
import { play, setSounds } from "../../core/sound";
import { NAME_LENGTH, ProfileContext, THEMES } from "../profile/profile";
import "./settings.css";

type Preferences = {
  widget: "desktop" | "top" | "strip";
  dayStart: number;
  remind: boolean;
  remindFrom: number;
  autostart: boolean;
  canAutostart: boolean;
  version: string;
  dataDir: string;
  backups: { name: string; time: string }[];
};

const WIDGETS = [
  { value: "desktop", label: "Desktop" },
  { value: "top", label: "On top" },
  { value: "strip", label: "Edge strip" },
] as const;
const ON_OFF = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
] as const;

export function Settings() {
  const { data, error: readError } = useBackend<Preferences>("preferences");
  const { run, error: actionError } = useAction();
  const { name, theme, sounds } = useContext(ProfileContext);
  const error = actionError ?? readError;
  if (!data) return error ? <p role="alert">{error}</p> : null;

  const remind = (enabled: boolean, from: number) =>
    run("preferences_set_reminder", { enabled, from });

  return (
    <div className="settings">
      <PageHead title="Settings" />
      {error && <p role="alert">{error}</p>}
      <Row title="Your name" text="Orb greets you with it.">
        <Name name={name ?? ""} onChange={(name) => run("profile_set_name", { name })} />
      </Row>
      <Row title="Look" text="Light, dark, or whatever Windows uses.">
        <Choices
          name="theme"
          options={THEMES}
          value={theme}
          onChange={(theme) => void run("profile_set_theme", { theme })}
        />
      </Row>
      <Row title="Sounds" text="When you add or finish something, and when the focus time is over.">
        <Choices
          name="sounds"
          options={ON_OFF}
          value={sounds ? "on" : "off"}
          onChange={(value) => {
            const enabled = value === "on";
            void run("profile_set_sounds", { enabled });
            setSounds(enabled);
            play("done");
          }}
        />
      </Row>
      <Row title="Widget" text="On the desktop, in front of every window, or a strip on the right edge.">
        <Choices
          name="widget"
          options={WIDGETS}
          value={data.widget}
          onChange={(mode) => void run("preferences_set_widget", { mode })}
        />
      </Row>
      <Row title="New day starts at" text="Anything you do before this time still belongs to the day before.">
        <Time
          label="New day starts at"
          minutes={data.dayStart}
          onChange={(minutes) => run("preferences_set_day_start", { minutes })}
        />
      </Row>
      <Row
        title="Remind before shutdown"
        text="If the day is not ended yet, Windows asks before it shuts down. You can always shut down anyway."
      >
        <Choices
          name="remind"
          options={ON_OFF}
          value={data.remind ? "on" : "off"}
          onChange={(value) => void remind(value === "on", data.remindFrom)}
        />
        {data.remind && (
          <label className="from">
            From
            <Time
              label="Remind from"
              minutes={data.remindFrom}
              onChange={(minutes) => remind(true, minutes)}
            />
          </label>
        )}
      </Row>
      <Row
        title="Start with Windows"
        text={
          data.canAutostart
            ? "Orb waits in the tray after you sign in."
            : "The test version never starts with Windows."
        }
      >
        {data.canAutostart && (
          <Choices
            name="autostart"
            options={ON_OFF}
            value={data.autostart ? "on" : "off"}
            onChange={(value) => void run("preferences_set_autostart", { enabled: value === "on" })}
          />
        )}
      </Row>
      <Backups
        backups={data.backups}
        onRestore={(name) => run("preferences_restore", { name })}
      />
      <Row title="Your data" text={data.dataDir}>
        <button className="secondary" onClick={() => void run("preferences_open_folder")}>
          Open folder
        </button>
      </Row>
      <p className="hint">Orb {data.version}. Everything stays on this computer. Icons by Phosphor.</p>
    </div>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="row">
      <div>
        <h2>{title}</h2>
        <p className="hint">{text}</p>
      </div>
      <div className="control">{children}</div>
    </section>
  );
}

type BackupsProps = {
  backups: Preferences["backups"];
  onRestore: (name: string) => Promise<boolean>;
};

function Backups({ backups, onRestore }: BackupsProps) {
  const [asked, setAsked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [restored, setRestored] = useState<string | null>(null);

  const restore = async (name: string, time: string) => {
    setBusy(true);
    setRestored((await onRestore(name)) ? time : null);
    setBusy(false);
    setAsked(null);
  };

  return (
    <section className="backups">
      <h2>Backups</h2>
      <p className="hint">Made on the first use of every day. The newest 14 are kept.</p>
      {restored && <p role="status">Everything is back to {when(restored)}.</p>}
      <ul>
        {backups.map(({ name, time }) => (
          <li key={name}>
            <span>
              {when(time)}
              {name.includes("before-restore") && ", before a restore"}
              {name.includes("before-update") && ", before an update"}
            </span>
            {asked === name ? (
              <span className="confirm">
                <span>Replace everything in Orb? Today's state is backed up first.</span>
                <button className="primary" disabled={busy} onClick={() => void restore(name, time)}>
                  Restore
                </button>
                <button className="secondary" disabled={busy} onClick={() => setAsked(null)}>
                  Cancel
                </button>
              </span>
            ) : (
              <button className="text-button" onClick={() => setAsked(name)}>
                Restore
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

type NameProps = { name: string; onChange: (name: string) => Promise<boolean> };

function Name({ name, onChange }: NameProps) {
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  return (
    <input
      className="name"
      aria-label="Your name"
      placeholder="No name"
      value={text}
      maxLength={NAME_LENGTH}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => void (text.trim() !== name && onChange(text))}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}

type TimeProps = {
  label: string;
  minutes: number;
  onChange: (minutes: number) => Promise<boolean>;
};

/** Always 24 hours, unlike the browser's own field. Saves when leaving the field. */
function Time({ label, minutes, onChange }: TimeProps) {
  const [text, setText] = useState(clock(minutes));
  useEffect(() => setText(clock(minutes)), [minutes]);
  const save = async () => {
    const [, hour, minute] = /^(\d{1,2})[:.]?(\d{2})$/.exec(text.trim()) ?? [];
    const value = Number(hour) * 60 + Number(minute);
    const valid = Number(hour) < 24 && Number(minute) < 60;
    if (!valid || value === minutes || !(await onChange(value))) setText(clock(minutes));
  };
  return (
    <input
      className="time"
      aria-label={label}
      value={text}
      maxLength={5}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => void save()}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}

function clock(minutes: number) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

function when(time: string) {
  return new Date(time).toLocaleString("en-US", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
