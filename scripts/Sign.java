import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.File;
import java.io.FileInputStream;
import java.nio.file.Files;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.List;

/** Firma una APK con la clave de La Mesa Camilla (v2; minSdk 26 no necesita v1) y la verifica. Uso: Sign <p12> <passFile> <in> <out> */
public class Sign {
    public static void main(String[] a) throws Exception {
        char[] pass = new String(Files.readAllBytes(new File(a[1]).toPath())).trim().toCharArray();
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (FileInputStream in = new FileInputStream(a[0])) { ks.load(in, pass); }
        PrivateKey key = (PrivateKey) ks.getKey("mesacamilla", pass);
        X509Certificate cert = (X509Certificate) ks.getCertificate("mesacamilla");
        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("MESACAMI", key, List.of(cert)).build();
        new ApkSigner.Builder(List.of(sc)).setInputApk(new File(a[2])).setOutputApk(new File(a[3]))
            .setMinSdkVersion(26).setV1SigningEnabled(false).setV2SigningEnabled(true).build().sign();
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[3])).build().verify();
        if (!r.isVerified()) { System.err.println("NO VERIFICA: " + r.getErrors()); System.exit(1); }
        byte[] d = MessageDigest.getInstance("SHA-256").digest(r.getSignerCertificates().get(0).getEncoded());
        StringBuilder sb = new StringBuilder();
        for (byte b : d) sb.append(String.format("%02X:", b));
        System.out.println("Firmada y verificada (v1=" + r.isVerifiedUsingV1Scheme() + ", v2=" + r.isVerifiedUsingV2Scheme() + ")");
        System.out.println("Certificado SHA-256: " + sb.substring(0, sb.length() - 1));
    }
}
