import { useContext, useEffect, useState, type ReactNode } from "react";
import { Choices } from "../../core/DayScreen";
import { PageHead } from "../../core/PageHead";
import { useAction, useBackend } from "../../core/backend";
import {
  calendar,
  clock,
  dayAndTime,
  fullDate,
  minutesOf,
  weekdayName,
  weekdayOf,
} from "../../core/dates";
import { Icon } from "../../core/Icon";
import { LANGUAGES, t } from "../../core/i18n";
import { play, setSounds } from "../../core/sound";
import { SetButtons, useOptions } from "../calendar/options";
import { NAME_LENGTH, ProfileContext, themes } from "../profile/profile";
import { LIMITS, type DayState } from "../signals/types";
import "./settings.css";

type Preferences = {
  widget: "desktop" | "top" | "strip";
  dayStart: number;
  remind: boolean;
  remindFrom: number;
  autostart: boolean;
  canAutostart: boolean;
  messagesBlocked: boolean;
  version: string;
  dataDir: string;
  backups: { name: string; time: string }[];
};

const onOff = (): { value: "on" | "off"; label: string }[] => [
  { value: "on", label: t.on },
  { value: "off", label: t.off },
];
/** A Saturday, a Sunday and a Monday. Weeks begin with one of them. */
const WEEK_STARTS = ["2027-01-02", "2027-01-03", "2027-01-04"];
const CALENDARS = ["gregory", "persian", "islamic-umalqura"] as const;

export function Settings() {
  const { data, error: readError } = useBackend<Preferences>("preferences");
  const { data: day } = useBackend<DayState>("signals_today");
  const { run, error: actionError } = useAction();
  const { options, change, error: calendarError } = useOptions();
  const { name, theme, sounds, language } = useContext(ProfileContext);
  const error = actionError ?? calendarError ?? readError;
  if (!data || !day || !options) return error ? <p role="alert">{error}</p> : null;

  const s = t.settings;
  const remind = (enabled: boolean, from: number) =>
    run("preferences_set_reminder", { enabled, from });

  return (
    <div className="settings">
      <PageHead title={t.pages.settings} />
      {error && <p role="alert">{error}</p>}
      <Group title={s.groups.you}>
        <Row title={s.name} text={s.nameHint}>
          <Name name={name ?? ""} onChange={(name) => run("profile_set_name", { name })} />
        </Row>
        <Row title={s.language} text={s.languageHint}>
          <Choices
            name="language"
            options={LANGUAGES}
            value={language}
            onChange={(language) => void run("profile_set_language", { language })}
          />
        </Row>
        <Row title={s.look} text={s.lookHint}>
          <Choices
            name="theme"
            options={themes()}
            value={theme}
            onChange={(theme) => void run("profile_set_theme", { theme })}
          />
        </Row>
        <Row title={s.sounds} text={s.soundsHint}>
          <Choices
            name="sounds"
            options={onOff()}
            value={sounds ? "on" : "off"}
            onChange={(value) => {
              const enabled = value === "on";
              void run("profile_set_sounds", { enabled });
              setSounds(enabled);
              play("done");
            }}
          />
        </Row>
      </Group>
      <Group title={s.groups.day}>
        <Row title={s.limit} text={s.limitHint}>
          <div className="numbers">
            <Choices
              name="limit"
              options={LIMITS.map((limit) => ({
                value: String(limit),
                label: t.digits(String(limit)),
              }))}
              value={String(day.limit)}
              onChange={(limit) => void run("signals_set_limit", { limit: Number(limit) })}
            />
          </div>
        </Row>
        <Row title={s.dayStart} text={s.dayStartHint}>
          <Time
            label={s.dayStart}
            minutes={data.dayStart}
            onChange={(minutes) => run("preferences_set_day_start", { minutes })}
          />
        </Row>
        <Row title={s.remind} text={s.remindHint}>
          <Choices
            name="remind"
            options={onOff()}
            value={data.remind ? "on" : "off"}
            onChange={(value) => void remind(value === "on", data.remindFrom)}
          />
          {data.remind && (
            <label className="from">
              {s.from}
              <Time
                label={s.remindFrom}
                minutes={data.remindFrom}
                onChange={(minutes) => remind(true, minutes)}
              />
            </label>
          )}
        </Row>
      </Group>
      <Group title={s.groups.calendar}>
        <Row title={s.plans} text={data.messagesBlocked ? s.plansBlocked : s.plansHint}>
          <Choices
            name="plans"
            options={onOff()}
            value={options.remind ? "on" : "off"}
            onChange={(value) => change({ remind: value === "on" })}
          />
        </Row>
        <Row title={s.mainCalendar} text={s.mainCalendarHint}>
          <Choices
            name="main"
            options={CALENDARS.map((value) => ({ value, label: t.calendar.names[value] }))}
            value={calendar.main}
            onChange={(main) => change({ main })}
          />
        </Row>
        <Row title={s.weekStart} text={s.weekStartHint}>
          <Choices
            name="week"
            options={WEEK_STARTS.map((day) => ({
              value: String(weekdayOf(day)),
              label: weekdayName(day),
            }))}
            value={String(calendar.weekStart)}
            onChange={(weekday) => change({ weekStart: Number(weekday) })}
          />
        </Row>
        <Row title={s.special} text={s.specialHint}>
          <SetButtons onChange={(sets) => change({ sets })} />
        </Row>
        <Row title={s.shift} text={`${s.shiftHint} ${fullDate(day.day, "islamic-umalqura")}`}>
          <Choices
            name="shift"
            options={(["-1", "0", "1"] as const).map((value) => ({
              value,
              label: s.shifts[value],
            }))}
            value={String(calendar.hijriShift) as "-1" | "0" | "1"}
            onChange={(shift) => change({ hijriShift: Number(shift) })}
          />
        </Row>
      </Group>
      <Group title={s.groups.computer}>
        <Row title={s.widget} text={s.widgetHint}>
          <Choices
            name="widget"
            options={(["desktop", "top", "strip"] as const).map((value) => ({
              value,
              label: s.widgets[value],
            }))}
            value={data.widget}
            onChange={(mode) => void run("preferences_set_widget", { mode })}
          />
        </Row>
        <Row title={s.autostart} text={data.canAutostart ? s.autostartHint : s.autostartTest}>
          {data.canAutostart && (
            <Choices
              name="autostart"
              options={onOff()}
              value={data.autostart ? "on" : "off"}
              onChange={(value) =>
                void run("preferences_set_autostart", { enabled: value === "on" })
              }
            />
          )}
        </Row>
      </Group>
      <Group title={s.groups.data}>
        <Row title={s.folder} text={data.dataDir}>
          <button className="secondary" onClick={() => void run("preferences_open_folder")}>
            {s.openFolder}
          </button>
        </Row>
        <Backups
          backups={data.backups}
          onRestore={(name) => run("preferences_restore", { name })}
        />
      </Group>
      <p className="hint about">{s.about(data.version)}</p>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      <div className="rows">{children}</div>
    </section>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="row">
      <div>
        <h3>{title}</h3>
        <p className="hint">{text}</p>
      </div>
      <div className="control">{children}</div>
    </div>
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
    <details className="backups">
      <summary>
        <span>
          <h3>{t.settings.backups}</h3>
          <span className="hint">{t.settings.backupsHint}</span>
        </span>
        <Icon name="right" />
      </summary>
      {restored && <p role="status">{t.settings.restored(dayAndTime(restored))}</p>}
      <ul>
        {backups.map(({ name, time }) => (
          <li key={name}>
            <span>
              {dayAndTime(time)}
              {name.includes("before-restore") && `${t.comma}${t.settings.beforeRestore}`}
              {name.includes("before-update") && `${t.comma}${t.settings.beforeUpdate}`}
            </span>
            {asked === name ? (
              <span className="confirm">
                <span>{t.settings.restoreAsk}</span>
                <button className="primary" disabled={busy} onClick={() => void restore(name, time)}>
                  {t.settings.restore}
                </button>
                <button className="secondary" disabled={busy} onClick={() => setAsked(null)}>
                  {t.cancel}
                </button>
              </span>
            ) : (
              <button className="text-button" onClick={() => setAsked(name)}>
                {t.settings.restore}
              </button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

type NameProps = { name: string; onChange: (name: string) => Promise<boolean> };

function Name({ name, onChange }: NameProps) {
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  return (
    <input
      className="name"
      aria-label={t.settings.name}
      placeholder={t.settings.noName}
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
  const shown = clock(minutes);
  useEffect(() => setText(shown), [shown]);
  const save = async () => {
    const value = minutesOf(text);
    if (value === null || value === minutes || !(await onChange(value))) setText(shown);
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
