package app.triply.roteiros.service;

import java.time.Duration;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;

import com.fasterxml.jackson.databind.JsonNode;

import app.triply.roteiros.client.PhotonClient;
import app.triply.roteiros.client.PhotonParser;
import app.triply.roteiros.exceptions.ApiException;
import app.triply.roteiros.model.Place;

/**
 * Busca de lugares perto do centro de uma cidade, via Photon, com cache em memória.
 * Qualquer falha do Photon (timeout, status de erro, resposta inválida) vira 502.
 */
@Service
public class PlaceSearchService {

    /** Meia largura da caixa de busca em volta do centro (~35 km): restringe à região da cidade. */
    static final double BBOX_DEGREES = 0.35;
    static final Duration CACHE_TTL = Duration.ofMinutes(10);
    static final int CACHE_MAX_ENTRIES = 500;

    private final PhotonClient photon;
    private final PlacesCache cache;

    @Autowired
    public PlaceSearchService(PhotonClient photon) {
        this(photon, new PlacesCache(CACHE_TTL.toMillis(), CACHE_MAX_ENTRIES, System::currentTimeMillis));
    }

    PlaceSearchService(PhotonClient photon, PlacesCache cache) {
        this.photon = photon;
        this.cache = cache;
    }

    /** q já validado (2 a 100 caracteres depois do trim). */
    public List<Place> search(String q, double lat, double lon, int limit) {
        String query = q.trim();
        String key = String.format(Locale.ROOT, "%s|%.2f|%.2f|%d", query.toLowerCase(Locale.ROOT), lat, lon, limit);
        List<Place> cached = cache.get(key);
        if (cached != null) return cached;

        List<Place> places;
        try {
            JsonNode json = photon.search(query, lat, lon, limit, bbox(lat, lon));
            places = PhotonParser.parse(json, limit);
        } catch (RestClientException | IllegalArgumentException e) {
            throw ApiException.placesUnavailable(e);
        }
        cache.put(key, places);
        return places;
    }

    static double[] bbox(double lat, double lon) {
        return new double[] {
                Math.max(-180, lon - BBOX_DEGREES),
                Math.max(-90, lat - BBOX_DEGREES),
                Math.min(180, lon + BBOX_DEGREES),
                Math.min(90, lat + BBOX_DEGREES),
        };
    }
}
