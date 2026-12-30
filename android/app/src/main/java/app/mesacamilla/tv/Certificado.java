package app.mesacamilla.tv;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.cert.Certificate;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.ECGenParameterSpec;
import java.text.SimpleDateFormat;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;

/**
 * Certificado propio de esta tele para abrir una página https en la red de casa. Los navegadores solo
 * dejan leer la inclinación del móvil en páginas https, y ninguna autoridad firma direcciones como
 * 192.168.0.12: por eso el móvil avisa una vez y hay que aceptarlo.
 *
 * La clave se crea en la tele, no sale de ella y no está en el repositorio. Android no trae con qué
 * crear certificados, así que se escribe a mano el poco DER que hace falta. Sin dependencias de
 * Android: se prueba en el ordenador.
 */
final class Certificado {
    private static final String ALIAS = "tele";
    /** El archivo ya es privado de la app: la contraseña solo cumple con el formato. */
    private static final char[] PASS = "mesa".toCharArray();
    private static final long DIA = 24L * 60 * 60 * 1000;
    private static final int DIAS = 390;

    private Certificado() {}

    /** Contexto TLS con el certificado guardado, o uno nuevo si caduca pronto o cambia la dirección. */
    static SSLContext contexto(File archivo, String ip) throws GeneralSecurityException, IOException {
        KeyStore ks = leer(archivo, ip);
        if (ks == null) {
            ks = crear(ip, System.currentTimeMillis());
            try (OutputStream out = new FileOutputStream(archivo)) {
                ks.store(out, PASS);
            }
        }
        KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        kmf.init(ks, PASS);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(kmf.getKeyManagers(), null, null);
        return ctx;
    }

    private static KeyStore leer(File archivo, String ip) {
        if (!archivo.isFile()) return null;
        try (InputStream in = new FileInputStream(archivo)) {
            KeyStore ks = KeyStore.getInstance("PKCS12");
            ks.load(in, PASS);
            X509Certificate c = (X509Certificate) ks.getCertificate(ALIAS);
            if (c == null) return null;
            c.checkValidity();
            c.checkValidity(new Date(System.currentTimeMillis() + 30 * DIA));
            return vale(c, ip) ? ks : null;
        } catch (GeneralSecurityException | IOException | RuntimeException roto) {
            return null;
        }
    }

    private static boolean vale(X509Certificate c, String ip) throws GeneralSecurityException {
        Collection<List<?>> nombres = c.getSubjectAlternativeNames();
        if (nombres == null) return false;
        for (List<?> n : nombres) if (Integer.valueOf(7).equals(n.get(0)) && ip.equals(n.get(1))) return true;
        return false;
    }

    static KeyStore crear(String ip, long ahora) throws GeneralSecurityException, IOException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair par = g.generateKeyPair();

        byte[] algoritmo = seq(oid(1, 2, 840, 10045, 4, 3, 2)); // ecdsa-with-SHA256
        byte[] nombre = seq(tlv(0x31, seq(oid(2, 5, 4, 3), tlv(0x0C, "La Mesa Camilla".getBytes(StandardCharsets.UTF_8)))));
        byte[] validez = seq(fecha(ahora - 2 * DIA), fecha(ahora + DIAS * DIA));
        byte[] extensiones = tlv(0xA3, seq(
            // Para qué dirección vale (subjectAltName) y para qué sirve (servidor web).
            seq(oid(2, 5, 29, 17), tlv(0x04, seq(tlv(0x87, InetAddress.getByName(ip).getAddress())))),
            seq(oid(2, 5, 29, 37), tlv(0x04, seq(oid(1, 3, 6, 1, 5, 5, 7, 3, 1))))
        ));
        byte[] cuerpo = seq(
            tlv(0xA0, tlv(0x02, new byte[] { 2 })),
            tlv(0x02, new BigInteger(100, new SecureRandom()).add(BigInteger.ONE).toByteArray()),
            algoritmo, nombre, validez, nombre, par.getPublic().getEncoded(), extensiones);

        Signature s = Signature.getInstance("SHA256withECDSA");
        s.initSign(par.getPrivate());
        s.update(cuerpo);
        byte[] der = seq(cuerpo, algoritmo, tlv(0x03, junta(new byte[] { 0 }, s.sign())));

        Certificate c = CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(der));
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        ks.setKeyEntry(ALIAS, par.getPrivate(), PASS, new Certificate[] { c });
        return ks;
    }

    // ---------- DER ----------

    private static byte[] seq(byte[]... partes) {
        return tlv(0x30, partes);
    }

    private static byte[] tlv(int tipo, byte[]... partes) {
        byte[] v = junta(partes);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(tipo);
        if (v.length < 0x80) b.write(v.length);
        else if (v.length < 0x100) {
            b.write(0x81);
            b.write(v.length);
        } else {
            b.write(0x82);
            b.write(v.length >> 8);
            b.write(v.length);
        }
        b.write(v, 0, v.length);
        return b.toByteArray();
    }

    private static byte[] junta(byte[]... partes) {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        for (byte[] p : partes) b.write(p, 0, p.length);
        return b.toByteArray();
    }

    private static byte[] oid(int... n) {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(n[0] * 40 + n[1]);
        for (int i = 2; i < n.length; i++) {
            for (int k = 28; k > 0; k -= 7) if (n[i] >> k != 0) b.write(0x80 | (n[i] >> k & 0x7F));
            b.write(n[i] & 0x7F);
        }
        return tlv(0x06, b.toByteArray());
    }

    private static byte[] fecha(long t) {
        SimpleDateFormat f = new SimpleDateFormat("yyMMddHHmmss'Z'", Locale.ROOT);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return tlv(0x17, f.format(new Date(t)).getBytes(StandardCharsets.US_ASCII));
    }
}
