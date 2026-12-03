package app.triply.roteiros.client;

import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.fasterxml.jackson.databind.JsonNode;

/** Chamada HTTP ao Photon (geocoding do OpenStreetMap). Erros saem como RestClientException. */
@Component
public class PhotonClient {

    private final RestClient restClient;

    public PhotonClient(RestClient photonRestClient) {
        this.restClient = photonRestClient;
    }

    /** Busca restrita à caixa (bbox) informada: minLon, minLat, maxLon, maxLat. */
    public JsonNode search(String q, double lat, double lon, int limit, double[] bbox) {
        // Valores como variáveis do template: assim o Spring codifica tudo (&, +, acentos).
        Map<String, Object> vars = Map.of(
                "q", q,
                "lat", coord(lat),
                "lon", coord(lon),
                "limit", limit,
                "bbox", coord(bbox[0]) + "," + coord(bbox[1]) + "," + coord(bbox[2]) + "," + coord(bbox[3]));
        return restClient.get()
                .uri("/api/?q={q}&lat={lat}&lon={lon}&limit={limit}&bbox={bbox}", vars)
                .retrieve()
                .body(JsonNode.class);
    }

    private static String coord(double value) {
        return String.format(Locale.ROOT, "%.5f", value);
    }
}
