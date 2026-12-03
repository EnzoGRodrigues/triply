package app.triply.roteiros.client;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import com.fasterxml.jackson.databind.JsonNode;

import app.triply.roteiros.model.Place;

/**
 * Converte a resposta GeoJSON do Photon em {@link Place}. Descarta features sem nome, sem
 * coordenadas ou sem id do OSM, e remove duplicados (mesmo id).
 *
 * <p>O Next repete esta conversão no plano B da busca ({@code src/server/external/photon.ts}).
 * Ao mudar categorias ou o formato do endereço aqui, mude lá também.
 */
public final class PhotonParser {

    private PhotonParser() {
    }

    /** Lança IllegalArgumentException se a resposta não tiver o formato esperado. */
    public static List<Place> parse(JsonNode root, int limit) {
        JsonNode features = root == null ? null : root.get("features");
        if (features == null || !features.isArray()) {
            throw new IllegalArgumentException("Resposta do Photon sem a lista de features");
        }
        List<Place> places = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (JsonNode feature : features) {
            if (places.size() >= limit) break;
            Place place = toPlace(feature);
            if (place != null && seen.add(place.id())) places.add(place);
        }
        return List.copyOf(places);
    }

    private static Place toPlace(JsonNode feature) {
        JsonNode props = feature.path("properties");
        String name = text(props, "name");
        String osmType = text(props, "osm_type");
        String osmId = text(props, "osm_id");
        JsonNode coords = feature.path("geometry").path("coordinates");
        if (name == null || osmType == null || osmId == null) return null;
        if (!coords.isArray() || coords.size() < 2 || !coords.get(0).isNumber() || !coords.get(1).isNumber()) {
            return null;
        }
        // GeoJSON guarda [longitude, latitude].
        double lon = coords.get(0).asDouble();
        double lat = coords.get(1).asDouble();
        return new Place(
                osmType + osmId,
                name,
                address(props),
                PlaceCategories.translate(text(props, "osm_value"), text(props, "osm_key")),
                lat,
                lon);
    }

    /** "Rua, número - bairro", com o que existir; null se não houver nada. */
    static String address(JsonNode props) {
        String street = text(props, "street");
        String number = text(props, "housenumber");
        String district = text(props, "district");
        if (district == null) district = text(props, "locality");

        String streetPart = street == null ? null : (number == null ? street : street + ", " + number);
        if (streetPart != null && district != null) return streetPart + " - " + district;
        return streetPart != null ? streetPart : district;
    }

    /** Texto do campo (número também vale, como osm_id); null se ausente ou vazio. */
    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull() || value.isContainerNode()) return null;
        String text = value.asText().trim();
        return text.isEmpty() ? null : text;
    }
}
