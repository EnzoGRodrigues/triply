package app.triply.roteiros.client;

import java.util.Map;

/**
 * Tradução para pt-BR das categorias do OpenStreetMap (osm_value, e osm_key como reserva).
 * Sem tradução, a categoria fica null: melhor nada do que "yes" ou "amenity" na tela.
 */
final class PlaceCategories {

    private static final Map<String, String> BY_VALUE = Map.ofEntries(
            Map.entry("museum", "Museu"),
            Map.entry("park", "Parque"),
            Map.entry("restaurant", "Restaurante"),
            Map.entry("fast_food", "Lanchonete"),
            Map.entry("food_court", "Praça de alimentação"),
            Map.entry("cafe", "Café"),
            Map.entry("bakery", "Padaria"),
            Map.entry("ice_cream", "Sorveteria"),
            Map.entry("bar", "Bar"),
            Map.entry("pub", "Bar"),
            Map.entry("nightclub", "Balada"),
            Map.entry("theatre", "Teatro"),
            Map.entry("cinema", "Cinema"),
            Map.entry("arts_centre", "Centro cultural"),
            Map.entry("attraction", "Atração"),
            Map.entry("viewpoint", "Mirante"),
            Map.entry("place_of_worship", "Templo"),
            Map.entry("church", "Igreja"),
            Map.entry("cathedral", "Catedral"),
            Map.entry("marketplace", "Mercado"),
            Map.entry("mall", "Shopping"),
            Map.entry("supermarket", "Supermercado"),
            Map.entry("stadium", "Estádio"),
            Map.entry("library", "Biblioteca"),
            Map.entry("gallery", "Galeria"),
            Map.entry("zoo", "Zoológico"),
            Map.entry("aquarium", "Aquário"),
            Map.entry("theme_park", "Parque de diversões"),
            Map.entry("station", "Estação"),
            Map.entry("subway_entrance", "Estação"),
            Map.entry("bus_station", "Rodoviária"),
            Map.entry("aerodrome", "Aeroporto"),
            Map.entry("hotel", "Hotel"),
            Map.entry("hostel", "Albergue"),
            Map.entry("monument", "Monumento"),
            Map.entry("memorial", "Memorial"),
            Map.entry("castle", "Castelo"),
            Map.entry("ruins", "Ruínas"),
            Map.entry("artwork", "Obra de arte"),
            Map.entry("university", "Universidade"),
            Map.entry("square", "Praça"),
            Map.entry("garden", "Jardim"),
            Map.entry("beach", "Praia"),
            Map.entry("peak", "Pico"),
            Map.entry("waterfall", "Cachoeira"),
            Map.entry("nature_reserve", "Reserva natural"),
            Map.entry("information", "Informações turísticas"),
            Map.entry("picnic_site", "Área de piquenique"),
            Map.entry("sports_centre", "Centro esportivo"),
            Map.entry("hospital", "Hospital"),
            Map.entry("pharmacy", "Farmácia"));

    private static final Map<String, String> BY_KEY = Map.of(
            "shop", "Loja",
            "historic", "Histórico");

    private PlaceCategories() {
    }

    static String translate(String osmValue, String osmKey) {
        String byValue = osmValue == null ? null : BY_VALUE.get(osmValue);
        if (byValue != null) return byValue;
        return osmKey == null ? null : BY_KEY.get(osmKey);
    }
}
