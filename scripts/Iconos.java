import java.awt.*;
import java.awt.geom.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

/**
 * Dibuja el icono y el banner de la tele de La Mesa Camilla (sin dependencias).
 * Uso: java scripts/Iconos.java android/app/src/main/res
 */
public class Iconos {
  static final Color CEREZA = new Color(0x8E1C24);
  static final Color CREMA = new Color(0xF3E9D2);
  static final Color TINTA = new Color(0x2B211B);
  static final Color TAPETE = new Color(0x2E6B47);
  static final Color ORO = new Color(0xD9A441);
  static final Color AMARILLO = new Color(0xF2BE22);
  static final Color AZUL = new Color(0x2058C9);
  static final Color ROJO = new Color(0xD7322B);
  static final Color VERDE = new Color(0x2F9A45);

  public static void main(String[] a) throws Exception {
    File res = new File(a.length > 0 ? a[0] : "android/app/src/main/res");
    String[] dens = {"mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"};
    int[] icon = {48, 72, 96, 144, 192};
    int[] fg = {108, 162, 216, 324, 432};
    for (int i = 0; i < dens.length; i++) {
      File dir = new File(res, "mipmap-" + dens[i]);
      dir.mkdirs();
      ImageIO.write(legacy(icon[i], false), "png", new File(dir, "ic_launcher.png"));
      ImageIO.write(legacy(icon[i], true), "png", new File(dir, "ic_launcher_round.png"));
      ImageIO.write(foreground(fg[i]), "png", new File(dir, "ic_launcher_foreground.png"));
    }
    File d = new File(res, "drawable-xhdpi");
    d.mkdirs();
    ImageIO.write(banner(320, 180), "png", new File(d, "banner.png"));
  }

  static Graphics2D g(BufferedImage im) {
    Graphics2D g = im.createGraphics();
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
    g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
    g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
    return g;
  }

  /** La mesa camilla vista desde arriba: faldilla de festón, tapete, un dado y dos fichas. */
  static void emblem(Graphics2D g, double cx, double cy, double r) {
    double ink = Math.max(1.2, r * 0.05);
    // Faldilla con festón.
    Path2D sk = new Path2D.Double();
    int n = 16;
    for (int i = 0; i <= n * 8; i++) {
      double t = i * 2 * Math.PI / (n * 8);
      double rr = r * (0.94 + 0.06 * Math.abs(Math.cos(t * n / 2)));
      double x = cx + Math.cos(t) * rr, y = cy + Math.sin(t) * rr;
      if (i == 0) sk.moveTo(x, y); else sk.lineTo(x, y);
    }
    sk.closePath();
    g.setColor(CREMA);
    g.fill(sk);
    g.setColor(TINTA);
    g.setStroke(new BasicStroke((float) ink, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
    g.draw(sk);
    // Tapete verde.
    double tr = r * 0.7;
    Ellipse2D tap = new Ellipse2D.Double(cx - tr, cy - tr, tr * 2, tr * 2);
    g.setColor(TAPETE);
    g.fill(tap);
    g.setColor(TINTA);
    g.draw(tap);
    // Dado.
    double ds = r * 0.52;
    double dx = cx - ds * 0.85, dy = cy - ds * 0.62;
    RoundRectangle2D die = new RoundRectangle2D.Double(dx, dy, ds, ds, ds * 0.3, ds * 0.3);
    g.setColor(Color.WHITE);
    g.fill(die);
    g.setColor(TINTA);
    g.draw(die);
    double pr = ds * 0.1;
    double[][] pips = {{0.27, 0.27}, {0.73, 0.27}, {0.5, 0.5}, {0.27, 0.73}, {0.73, 0.73}};
    for (double[] p : pips) g.fill(new Ellipse2D.Double(dx + p[0] * ds - pr, dy + p[1] * ds - pr, pr * 2, pr * 2));
    // Fichas.
    token(g, cx + r * 0.36, cy - r * 0.18, r * 0.2, AMARILLO, ink);
    token(g, cx + r * 0.1, cy + r * 0.36, r * 0.2, ROJO, ink);
    token(g, cx - r * 0.38, cy + r * 0.32, r * 0.17, AZUL, ink);
  }

  static void token(Graphics2D g, double x, double y, double r, Color c, double ink) {
    Ellipse2D e = new Ellipse2D.Double(x - r, y - r, r * 2, r * 2);
    g.setColor(c);
    g.fill(e);
    g.setColor(TINTA);
    g.draw(e);
    g.setColor(new Color(255, 255, 255, 110));
    double k = r * 0.55;
    g.draw(new Ellipse2D.Double(x - k, y - k, k * 2, k * 2));
  }

  static BufferedImage legacy(int s, boolean round) {
    BufferedImage im = new BufferedImage(s, s, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = g(im);
    Shape bg = round ? new Ellipse2D.Double(0, 0, s, s) : new RoundRectangle2D.Double(0, 0, s, s, s * 0.22, s * 0.22);
    g.setColor(CEREZA);
    g.fill(bg);
    emblem(g, s / 2.0, s / 2.0, s * 0.4);
    g.dispose();
    return im;
  }

  static BufferedImage foreground(int s) {
    BufferedImage im = new BufferedImage(s, s, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = g(im);
    // Zona segura: el círculo central de 66/108.
    emblem(g, s / 2.0, s / 2.0, s * 0.3);
    g.dispose();
    return im;
  }

  static BufferedImage banner(int w, int h) {
    BufferedImage im = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = g(im);
    g.setColor(CEREZA);
    g.fillRect(0, 0, w, h);
    // Banderines de verbena arriba.
    Color[] fiesta = {new Color(0x26A69A), new Color(0xF26B5B), new Color(0xF7D046), new Color(0x4FA3E0), new Color(0xE2557C), new Color(0x7CCB8F)};
    for (int i = 0; i < 11; i++) {
      double x = 6 + i * 29;
      Path2D t = new Path2D.Double();
      t.moveTo(x, 4); t.lineTo(x + 22, 4); t.lineTo(x + 11, 20); t.closePath();
      g.setColor(fiesta[i % fiesta.length]);
      g.fill(t);
    }
    g.setColor(new Color(0x5B1016));
    g.setStroke(new BasicStroke(1.5f));
    g.drawLine(0, 4, w, 4);
    emblem(g, 72, 104, 54);
    g.setColor(CREMA);
    Font f = new Font("Serif", Font.BOLD, 34);
    g.setFont(f);
    g.drawString("La Mesa", 140, 96);
    g.drawString("Camilla", 140, 134);
    g.setColor(ORO);
    g.setFont(new Font("SansSerif", Font.PLAIN, 13));
    g.drawString("Juegos de mesa en familia", 141, 156);
    g.dispose();
    return im;
  }
}
