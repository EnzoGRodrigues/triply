package app.triply.roteiros.places;

/** Lugar encontrado na busca. address e category podem ser null. */
public record Place(
        String id,
        String name,
        String address,
        String category,
        double latitude,
        double longitude) {
}
