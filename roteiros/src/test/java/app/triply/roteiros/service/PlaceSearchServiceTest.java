package app.triply.roteiros.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.io.IOException;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import app.triply.roteiros.client.PhotonClient;
import app.triply.roteiros.config.PhotonConfig;
import app.triply.roteiros.exceptions.ApiException;
import app.triply.roteiros.model.Place;

/** Sem rede: o MockRestServiceServer responde no lugar do Photon. */
class PlaceSearchServiceTest {

    private MockRestServiceServer server;
    private PlaceSearchService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = PhotonConfig.builder("https://photon.test");
        server = MockRestServiceServer.bindTo(builder).build();
        service = new PlaceSearchService(new PhotonClient(builder.build()));
    }

    @Test
    void converteOGeoJsonDoPhoton() throws IOException {
        server.expect(once(), request -> {
                    assertThat(request.getURI().getPath()).isEqualTo("/api/");
                    // getQuery() já vem decodificada.
                    assertThat(request.getURI().getQuery())
                            .contains("q=MASP & cia")
                            .contains("lat=-23.55000")
                            .contains("lon=-46.63000")
                            .contains("limit=8")
                            .contains("bbox=-46.98000,-23.90000,-46.28000,-23.20000");
                })
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.USER_AGENT, PhotonConfig.USER_AGENT))
                .andRespond(withSuccess(fixture(), MediaType.APPLICATION_JSON));

        List<Place> places = service.search("  MASP & cia ", -23.55, -46.63, 8);

        server.verify();
        assertThat(places).containsExactly(
                new Place("N4337375691", "Museu de Arte de São Paulo Assis Chateaubriand",
                        "Avenida Paulista, 1578 - Bela Vista", "Museu", -23.5613991, -46.6558819),
                new Place("W24399405", "Parque Ibirapuera", "Vila Mariana", "Parque", -23.5874, -46.6576),
                new Place("R123", "Liberdade", null, null, -23.5558, -46.6339),
                new Place("N555", "Café Girondino", null, "Café", -23.55, -46.64));
    }

    @Test
    void respeitaOLimiteDepoisDeFiltrar() throws IOException {
        server.expect(once(), request -> { }).andRespond(withSuccess(fixture(), MediaType.APPLICATION_JSON));
        assertThat(service.search("masp", -23.55, -46.63, 2)).extracting(Place::id)
                .containsExactly("N4337375691", "W24399405");
    }

    @Test
    void segundaBuscaIgualVemDoCache() throws IOException {
        server.expect(once(), request -> { }).andRespond(withSuccess(fixture(), MediaType.APPLICATION_JSON));

        List<Place> first = service.search("MASP", -23.5501, -46.6299, 8);
        // Mesma chave: minúsculas, trim e coordenadas arredondadas a 2 casas.
        List<Place> second = service.search("  masp ", -23.5498, -46.6302, 8);

        server.verify();
        assertThat(second).isEqualTo(first);
    }

    @Test
    void photonComErroViraErro502() {
        server.expect(once(), request -> { }).andRespond(withServerError());
        assertExternalError(() -> service.search("masp", -23.55, -46.63, 8));
    }

    @Test
    void photonForaDoArViraErro502() {
        server.expect(once(), request -> { }).andRespond(withException(new SocketTimeoutException("timeout")));
        assertExternalError(() -> service.search("masp", -23.55, -46.63, 8));
    }

    @Test
    void respostaInvalidaViraErro502() {
        server.expect(once(), request -> { }).andRespond(withSuccess("<html>", MediaType.APPLICATION_JSON));
        assertExternalError(() -> service.search("masp", -23.55, -46.63, 8));
    }

    @Test
    void respostaSemFeaturesViraErro502() {
        server.expect(once(), request -> { }).andRespond(withSuccess("{\"type\":\"x\"}", MediaType.APPLICATION_JSON));
        assertExternalError(() -> service.search("masp", -23.55, -46.63, 8));
    }

    @Test
    void falhaNaoEntraNoCache() throws IOException {
        server.expect(once(), request -> { }).andRespond(withServerError());
        server.expect(once(), request -> { }).andRespond(withSuccess(fixture(), MediaType.APPLICATION_JSON));

        assertExternalError(() -> service.search("masp", -23.55, -46.63, 8));
        assertThat(service.search("masp", -23.55, -46.63, 8)).hasSize(4);
        server.verify();
    }

    private static void assertExternalError(Runnable call) {
        assertThatThrownBy(call::run)
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.status()).isEqualTo(HttpStatus.BAD_GATEWAY);
                    assertThat(ex.code()).isEqualTo("EXTERNAL_API_ERROR");
                    assertThat(ex.getMessage())
                            .isEqualTo("Não foi possível buscar lugares agora. Tente de novo em instantes.");
                });
    }

    private static String fixture() throws IOException {
        return new ClassPathResource("photon-masp.json").getContentAsString(StandardCharsets.UTF_8);
    }
}
