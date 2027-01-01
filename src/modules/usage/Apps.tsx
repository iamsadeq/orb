import { useState, type ReactNode } from "react";
import { Icon } from "../../core/Icon";
import { useAction } from "../../core/backend";
import { duration } from "../../core/dates";
import { t } from "../../core/i18n";
import { AppIcon } from "./AppIcon";
import { byGroup, GROUPS, groupColor, groupTitle, type DayUsage, type Group } from "./types";
import "./apps.css";

const SHORT_LIST = 6;

function Swatch({ group }: { group: Group }) {
  return <i className="swatch" style={{ background: groupColor(group) }} />;
}

/** Always in the same order, whatever was used most. */
export function Legend({ groups }: { groups: Group[] }) {
  return (
    <span className="legend aside">
      {GROUPS.filter((group) => groups.includes(group)).map((group) => (
        <span key={group}>
          <Swatch group={group} />
          {groupTitle(group)}
        </span>
      ))}
    </span>
  );
}

/** The apps of a day on the left, their groups on the right. */
export function Apps({ usage, children }: { usage: DayUsage; children?: ReactNode }) {
  const [all, setAll] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const { run, error } = useAction();
  const { apps, active } = usage;
  const longest = Math.max(...apps.map((app) => app.minutes), 1);
  const groups = byGroup(apps);

  return (
    <div className="pair">
      <section className="apps" aria-label={t.usage.apps}>
        <div className="section-head">
          <h2>{t.usage.apps}</h2>
          {apps.some((app) => app.id !== null) && (
            <button className="text-button aside" onClick={() => setChoosing(!choosing)}>
              {choosing ? t.done : t.usage.changeGroups}
            </button>
          )}
        </div>
        <ul>
          {(all ? apps : apps.slice(0, SHORT_LIST)).map(({ id, name, group, minutes }) => (
            <li key={id ?? "rest"}>
              <AppIcon id={id} name={name} />
              <span className="name" title={name}>
                {id === null ? t.usage.rest : <bdi>{name}</bdi>}
              </span>
              {choosing && id !== null ? (
                <select
                  aria-label={t.usage.groupOf(name)}
                  value={group}
                  onChange={(event) =>
                    void run("usage_set_group", { name, group: event.target.value })
                  }
                >
                  <button type="button">
                    <Swatch group={group} />
                    {groupTitle(group)}
                  </button>
                  {GROUPS.map((choice) => (
                    <option key={choice} value={choice}>
                      <Swatch group={choice} />
                      {groupTitle(choice)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="track">
                  <span
                    style={{
                      width: `${(minutes / longest) * 100}%`,
                      background: groupColor(group),
                    }}
                  />
                </span>
              )}
              <span className="time">{duration(minutes)}</span>
            </li>
          ))}
        </ul>
        {apps.length > SHORT_LIST && (
          <button className="text-button more" onClick={() => setAll(!all)}>
            {all ? t.usage.fewer : t.usage.showAll(apps.length)}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <div className="beside">
        {children}
        {groups.length > 0 && (
          <section className="groups" aria-label={t.usage.whereTitle}>
            <h2>{t.usage.whereTitle}</h2>
            <div className="bar" aria-hidden="true">
              {groups.map(({ group, minutes }) => (
                <span key={group} style={{ flexGrow: minutes, background: groupColor(group) }} />
              ))}
            </div>
            <ul>
              {groups.map(({ group, minutes }) => (
                <li key={group}>
                  <span className="group-icon" style={{ background: groupColor(group) }}>
                    <Icon name={group} />
                  </span>
                  <span>{groupTitle(group)}</span>
                  <span className="time">{duration(minutes)}</span>
                  <span className="share">{t.digits(`${Math.round((minutes / active) * 100)}%`)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
