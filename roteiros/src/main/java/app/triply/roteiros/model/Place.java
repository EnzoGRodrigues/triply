package app.triply.roteiros.model;

/** Lugar encontrado na busca. address e category podem ser null. */
public record Place(
        String id,
        String name,
        String address,
        String category,
        double latitude,
        double longitude) {
}
