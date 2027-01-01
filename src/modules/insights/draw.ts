import { isRightToLeft, t } from "../../core/i18n";
import { arcs } from "../../core/Orb";
import logo from "../../logo.svg";

export const WIDTH = 1080;
export const HEIGHT = 1350;
const FONT = '"Rethink Sans Variable"';
/** With a second one for the letters it does not have. */
const FONTS = `${FONT}, "Segoe UI"`;
const MIDDLE = WIDTH / 2;

/** The same Orb as in the app, with all of its arcs lit. */
export async function drawCard(canvas: HTMLCanvasElement, done: number, all: number) {
  const mark = new Image();
  mark.src = logo;
  await Promise.all([mark.decode(), document.fonts.load(`600 100px ${FONT}`)]);
  const c = canvas.getContext("2d")!;
  const gradient = (shape: CanvasGradient, ...stops: [number, string][]) => {
    for (const [at, color] of stops) shape.addColorStop(at, color);
    return shape;
  };

  c.reset();
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 0, HEIGHT), [0, "#17171b"], [1, "#070708"]);
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // The drawing of the Orb is 388 wide and has its middle at 256, 256.
  c.save();
  c.translate(MIDDLE, 480);
  c.scale(1.62, 1.62);
  c.translate(-256, -256);
  const disc = (radius: number, fill: string | CanvasGradient) => {
    c.beginPath();
    c.arc(256, 256, radius, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
  };
  disc(
    290,
    gradient(
      c.createRadialGradient(256, 256, 60, 256, 256, 290),
      [0, "rgba(196,192,220,.36)"],
      [1, "rgba(196,192,220,0)"],
    ),
  );
  c.lineWidth = 34;
  c.lineCap = "round";
  c.strokeStyle = gradient(c.createLinearGradient(0, 90, 0, 420), [0, "#e2dff5"], [1, "#9a95b6"]);
  for (const arc of arcs(3)) c.stroke(new Path2D(arc));
  disc(96, gradient(c.createLinearGradient(0, 160, 0, 352), [0, "#55555d"], [1, "#101012"]));
  disc(
    96,
    gradient(
      c.createRadialGradient(225, 202, 0, 225, 202, 96),
      [0, "rgba(255,255,255,.6)"],
      [1, "rgba(255,255,255,0)"],
    ),
  );
  c.beginPath();
  c.arc(256, 256, 95, 0, 2 * Math.PI);
  c.lineWidth = 2;
  c.strokeStyle = gradient(
    c.createLinearGradient(161, 161, 351, 351),
    [0, "rgba(255,255,255,.56)"],
    [0.4, "rgba(255,255,255,.1)"],
    [1, "rgba(255,255,255,.28)"],
  );
  c.stroke();
  disc(32, "#fff");
  c.restore();

  const isRight = isRightToLeft();
  // Arabic letters hold on to each other.
  const spacing = (pixels: number) => (c.letterSpacing = `${isRight ? 0 : pixels}px`);
  c.direction = isRight ? "rtl" : "ltr";
  c.textAlign = "center";
  c.font = `600 150px ${FONTS}`;
  spacing(-7);
  c.fillStyle = gradient(
    c.createLinearGradient(0, 890, 0, 1010),
    [0.1, "#ffffff"],
    [0.5, "#d4d4d9"],
    [1, "#8a8a90"],
  );
  c.fillText(t.insights.cardNumber(done, all), MIDDLE, 1000);
  c.font = `500 46px ${FONTS}`;
  spacing(-1);
  c.fillStyle = "rgba(245,245,247,.68)";
  c.fillText(t.insights.cardLine, MIDDLE, isRight ? 1108 : 1080);

  const line = t.insights.cardMade;
  c.font = `500 34px ${FONTS}`;
  spacing(0);
  c.fillStyle = "rgba(245,245,247,.5)";
  const size = 46;
  const half = (size + 16 + c.measureText(line).width) / 2;
  c.textAlign = isRight ? "right" : "left";
  if (isRight) {
    c.drawImage(mark, MIDDLE + half - size, 1228, size, size);
    c.fillText(line, MIDDLE + half - size - 16, 1263);
  } else {
    c.drawImage(mark, MIDDLE - half, 1228, size, size);
    c.fillText(line, MIDDLE - half + size + 16, 1263);
  }
}
