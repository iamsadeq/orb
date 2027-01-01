import { useContext, useState, type FormEvent } from "react";
import { Choices } from "../../core/DayScreen";
import { Orb } from "../../core/Orb";
import { TitleBar } from "../../core/TitleBar";
import { useAction } from "../../core/backend";
import { play } from "../../core/sound";
import { NAME_LENGTH, ProfileContext, THEMES, withName } from "./profile";
import "./welcome.css";

/** The first time Orb opens. Every answer lights an arc, like a signal does. */
export function Welcome() {
  const { theme } = useContext(ProfileContext);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const { run, error } = useAction();
  const called = name.trim();

  const next = (event?: FormEvent) => {
    event?.preventDefault();
    play(step === 1 ? "signal" : "done");
    setStep(step + 1);
  };

  return (
    <div className="welcome">
      <TitleBar />
      <main>
        <Orb done={[step > 0, step > 1, step > 1]} />
        {step === 0 && (
          <form onSubmit={next}>
            <h1>Hello. What should I call you?</h1>
            <p>Orb uses your name to greet you. It stays on this computer.</p>
            <input
              autoFocus
              aria-label="Your name"
              placeholder="Your name"
              maxLength={NAME_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <div className="welcome-buttons">
              <button className="primary" disabled={!called}>
                Continue
              </button>
              <button type="button" className="secondary" onClick={() => (setName(""), next())}>
                Skip
              </button>
            </div>
          </form>
        )}
        {step === 1 && (
          <form onSubmit={next}>
            <h1>{called ? `Nice to meet you, ${called}.` : "Nice to meet you."} Light or dark?</h1>
            <p>You can change it in the settings at any time.</p>
            <Choices
              name="theme"
              options={THEMES}
              value={theme}
              onChange={(theme) => void run("profile_set_theme", { theme })}
            />
            <div className="welcome-buttons">
              <button className="primary" autoFocus>
                Continue
              </button>
            </div>
          </form>
        )}
        {step === 2 && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run("profile_set_name", { name });
            }}
          >
            <h1>{withName("You are ready", called)}</h1>
            <p>
              Choose three signals every day: the three things you want to finish. Each one you
              finish lights an arc, just like now.
            </p>
            <div className="welcome-buttons">
              <button className="primary" autoFocus>
                Start
              </button>
            </div>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </main>
    </div>
  );
}
