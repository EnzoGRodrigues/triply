package app.triply.roteiros.config;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * RestClient do Photon: URL configurável (PHOTON_URL), User-Agent identificado e timeouts.
 * 15 s porque a instância pública do Photon chega a levar 10–13 s em buscas com várias
 * palavras, e no plano gratuito do Render (0,1 CPU) a primeira conexão TLS já leva ~5 s.
 * O Next espera até 20 s pela busca.
 */
@Configuration
public class PhotonConfig {

    /** A política de uso do Photon/OSM pede um User-Agent que identifique a aplicação. */
    public static final String USER_AGENT =
            "Triply-Roteiros/1.0 (trabalho academico DSW3; https://github.com/EnzoGRodrigues/triply)";
    static final Duration TIMEOUT = Duration.ofSeconds(15);

    @Bean
    RestClient photonRestClient(@Value("${triply.photon.url}") String photonUrl) {
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(TIMEOUT);
        return builder(photonUrl).requestFactory(factory).build();
    }

    /** Base comum ao bean e aos testes (que trocam a requisição real por um servidor falso). */
    public static RestClient.Builder builder(String photonUrl) {
        return RestClient.builder()
                .baseUrl(photonUrl)
                .defaultHeader(HttpHeaders.USER_AGENT, USER_AGENT);
    }
}
