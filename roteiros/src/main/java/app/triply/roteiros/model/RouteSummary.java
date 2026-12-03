package app.triply.roteiros.model;

import java.util.List;

/** Resumo do percurso: trechos na ordem das paradas e os totais. */
public record RouteSummary(
        List<Leg> legs,
        double distanceKm,
        int travelMinutes,
        int visitMinutes,
        int totalMinutes) {
}
