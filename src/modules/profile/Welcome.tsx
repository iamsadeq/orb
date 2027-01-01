import { useContext, useState, type FormEvent } from "react";
import { Choices } from "../../core/DayScreen";
import { Orb } from "../../core/Orb";
import { TitleBar } from "../../core/TitleBar";
import { useAction } from "../../core/backend";
import { LANGUAGES, t, type Language } from "../../core/i18n";
import { play } from "../../core/sound";
import { NAME_LENGTH, ProfileContext, themes, withName } from "./profile";
import "./welcome.css";

/** The first time Orb opens. Every answer lights an arc, like a signal does. */
export function Welcome() {
  const { theme, language } = useContext(ProfileContext);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const { run, error } = useAction();
  const called = name.trim();

  const next = (event?: FormEvent) => {
    event?.preventDefault();
    play(step === 2 ? "signal" : "done");
    setStep(step + 1);
  };
  const choose = async (language: Language) => {
    if (await run("profile_set_language", { language })) next();
  };

  return (
    <div className="welcome">
      <TitleBar />
      <main>
        <Orb done={[step > 0, step > 1, step > 2]} />
        {step === 0 && (
          <form key="language" onSubmit={(event) => event.preventDefault()}>
            <h1>{t.welcome.language}</h1>
            <p>{t.welcome.languageHint}</p>
            <div className="languages">
              {LANGUAGES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="secondary"
                  lang={value}
                  autoFocus={value === language}
                  onClick={() => void choose(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </form>
        )}
        {step === 1 && (
          <form key="name" onSubmit={next}>
            <h1>{t.welcome.name}</h1>
            <p>{t.welcome.nameHint}</p>
            <input
              autoFocus
              aria-label={t.welcome.yourName}
              placeholder={t.welcome.yourName}
              maxLength={NAME_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <div className="welcome-buttons">
              <button className="primary" disabled={!called}>
                {t.next}
              </button>
              <button type="button" className="secondary" onClick={() => (setName(""), next())}>
                {t.welcome.skip}
              </button>
            </div>
          </form>
        )}
        {step === 2 && (
          <form key="theme" onSubmit={next}>
            <h1>{t.welcome.theme(called)}</h1>
            <p>{t.welcome.themeHint}</p>
            <Choices
              name="theme"
              options={themes()}
              value={theme}
              onChange={(theme) => void run("profile_set_theme", { theme })}
            />
            <div className="welcome-buttons">
              <button className="primary" autoFocus>
                {t.next}
              </button>
            </div>
          </form>
        )}
        {step === 3 && (
          <form
            key="ready"
            onSubmit={(event) => {
              event.preventDefault();
              void run("profile_set_name", { name });
            }}
          >
            <h1>{withName(t.welcome.ready, called)}</h1>
            <p>{t.welcome.readyHint}</p>
            <div className="welcome-buttons">
              <button className="primary" autoFocus>
                {t.welcome.start}
              </button>
            </div>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </main>
    </div>
  );
}
