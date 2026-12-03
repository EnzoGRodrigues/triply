package app.triply.roteiros.controller;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import app.triply.roteiros.dto.PlacesResponse;
import app.triply.roteiros.exceptions.ApiException;
import app.triply.roteiros.service.PlaceSearchService;

@RestController
public class PlacesController {

    private final PlaceSearchService places;

    public PlacesController(PlaceSearchService places) {
        this.places = places;
    }

    /** Busca lugares perto de lat/lon (centro da cidade). */
    @GetMapping("/v1/places")
    PlacesResponse search(
            @RequestParam String q,
            @RequestParam double lat,
            @RequestParam double lon,
            @RequestParam(defaultValue = "8") int limit) {
        // Validação manual: o tamanho de q conta depois do trim. As comparações negadas pegam NaN.
        Map<String, String> fields = new LinkedHashMap<>();
        int length = q.trim().length();
        if (length < 2 || length > 100) fields.put("q", "Digite de 2 a 100 caracteres.");
        if (!(lat >= -90 && lat <= 90)) fields.put("lat", "Latitude deve estar entre -90 e 90.");
        if (!(lon >= -180 && lon <= 180)) fields.put("lon", "Longitude deve estar entre -180 e 180.");
        if (limit < 1 || limit > 15) fields.put("limit", "O limite deve estar entre 1 e 15.");
        if (!fields.isEmpty()) throw ApiException.validation(fields);

        return new PlacesResponse(places.search(q, lat, lon, limit));
    }
}
