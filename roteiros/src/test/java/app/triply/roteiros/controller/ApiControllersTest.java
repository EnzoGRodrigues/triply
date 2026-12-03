package app.triply.roteiros.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import app.triply.roteiros.exceptions.ApiException;
import app.triply.roteiros.model.Place;
import app.triply.roteiros.service.PlaceSearchService;
import app.triply.roteiros.service.RouteCalculator;
import app.triply.roteiros.service.RouteOptimizer;

@WebMvcTest
@Import({RouteCalculator.class, RouteOptimizer.class})
class ApiControllersTest {

    private static final String SAO_PAULO = """
            {"mode": "a_pe", "stops": [
              {"latitude": -23.5614, "longitude": -46.6559, "durationMinutes": 90},
              {"latitude": -23.5558, "longitude": -46.6339, "durationMinutes": 60},
              {"latitude": -23.5874, "longitude": -46.6576, "durationMinutes": 120}
            ]}""";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private PlaceSearchService places;

    @Test
    void health() throws Exception {
        mvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void summary() throws Exception {
        mvc.perform(post("/v1/route/summary").contentType(MediaType.APPLICATION_JSON).content(SAO_PAULO))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.legs", hasSize(2)))
                .andExpect(jsonPath("$.legs[0].distanceKm").isNumber())
                .andExpect(jsonPath("$.legs[0].minutes").isNumber())
                .andExpect(jsonPath("$.visitMinutes").value(270))
                .andExpect(jsonPath("$.totalMinutes").isNumber());
    }

    @Test
    void optimize() throws Exception {
        // MASP → Liberdade → Ibirapuera: a Liberdade é a mais perto do MASP, a ordem se mantém.
        mvc.perform(post("/v1/route/optimize").contentType(MediaType.APPLICATION_JSON).content(SAO_PAULO))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order", hasSize(3)))
                .andExpect(jsonPath("$.order[0]").value(0))
                .andExpect(jsonPath("$.order[1]").value(1))
                .andExpect(jsonPath("$.summary.legs", hasSize(2)))
                .andExpect(jsonPath("$.summary.visitMinutes").value(270));
    }

    @Test
    void listaDeParadasVazia() throws Exception {
        mvc.perform(post("/v1/route/summary").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\": \"carro\", \"stops\": []}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.message").value("Confira os dados enviados."))
                .andExpect(jsonPath("$.error.fields.stops").value("Envie de 1 a 25 paradas."));
    }

    @Test
    void modoInvalido() throws Exception {
        mvc.perform(post("/v1/route/summary").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\": \"aviao\", \"stops\": [{\"latitude\": 0, \"longitude\": 0, \"durationMinutes\": 0}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields.mode")
                        .value("Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro."));
    }

    @Test
    void camposDaParadaForaDoIntervalo() throws Exception {
        mvc.perform(post("/v1/route/summary").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stops\": [{\"latitude\": 95, \"longitude\": 0, \"durationMinutes\": 800}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields.mode").exists())
                .andExpect(jsonPath("$.error.fields['stops[0].latitude']").value("Latitude deve estar entre -90 e 90."))
                .andExpect(jsonPath("$.error.fields['stops[0].longitude']").doesNotExist())
                .andExpect(jsonPath("$.error.fields['stops[0].durationMinutes']")
                        .value("A duração deve estar entre 0 e 720 minutos."));
    }

    @Test
    void jsonMalformado() throws Exception {
        mvc.perform(post("/v1/route/optimize").contentType(MediaType.APPLICATION_JSON).content("{\"mode\": "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.fields.body").exists());
    }

    @Test
    void rotaInexistente() throws Exception {
        mvc.perform(get("/v1/nada"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.code").value("NOT_FOUND"))
                .andExpect(jsonPath("$.error.message").value("Recurso não encontrado."))
                .andExpect(jsonPath("$.error.fields").doesNotExist());
    }

    @Test
    void metodoErrado() throws Exception {
        mvc.perform(get("/v1/route/summary"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
    }

    @Test
    void buscaDeLugares() throws Exception {
        when(places.search(eq("masp"), eq(-23.55), eq(-46.63), eq(8))).thenReturn(List.of(
                new Place("N1", "MASP", "Avenida Paulista, 1578 - Bela Vista", "Museu", -23.56, -46.65)));

        mvc.perform(get("/v1/places").param("q", "masp").param("lat", "-23.55").param("lon", "-46.63"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results", hasSize(1)))
                .andExpect(jsonPath("$.results[0].id").value("N1"))
                .andExpect(jsonPath("$.results[0].category").value("Museu"));
        verify(places).search("masp", -23.55, -46.63, 8);
    }

    @Test
    void buscaDeLugaresComParametrosInvalidos() throws Exception {
        mvc.perform(get("/v1/places").param("q", " a ").param("lat", "-91").param("lon", "0").param("limit", "20"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields.q").value("Digite de 2 a 100 caracteres."))
                .andExpect(jsonPath("$.error.fields.lat").exists())
                .andExpect(jsonPath("$.error.fields.lon").doesNotExist())
                .andExpect(jsonPath("$.error.fields.limit").exists());
        verifyNoInteractions(places);
    }

    @Test
    void buscaDeLugaresSemParametro() throws Exception {
        mvc.perform(get("/v1/places").param("q", "masp").param("lat", "-23.55"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields.lon").value("Campo obrigatório."));
    }

    @Test
    void buscaDeLugaresComNumeroInvalido() throws Exception {
        mvc.perform(get("/v1/places").param("q", "masp").param("lat", "abc").param("lon", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.fields.lat").value("Valor inválido."));
    }

    @Test
    void photonForaDoAr() throws Exception {
        when(places.search(anyString(), anyDouble(), anyDouble(), anyInt()))
                .thenThrow(ApiException.placesUnavailable(new RuntimeException("timeout")));

        mvc.perform(get("/v1/places").param("q", "masp").param("lat", "-23.55").param("lon", "-46.63"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error.code").value("EXTERNAL_API_ERROR"))
                .andExpect(jsonPath("$.error.message")
                        .value("Não foi possível buscar lugares agora. Tente de novo em instantes."));
    }
}
