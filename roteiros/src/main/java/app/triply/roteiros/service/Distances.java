package app.triply.roteiros.service;

import app.triply.roteiros.model.Stop;

/**
 * Distâncias em km. Não há roteamento por ruas: usamos Haversine (linha reta na esfera)
 * multiplicado por um fator de desvio urbano, porque ruas não são linha reta.
 */
public final class Distances {

    /** Raio médio da Terra, em km. */
    public static final double EARTH_RADIUS_KM = 6371;
    /** Quanto o caminho pelas ruas costuma ser maior que a linha reta. */
    public static final double URBAN_DETOUR_FACTOR = 1.3;

    private Distances() {
    }

    /** Distância em linha reta (grande círculo) entre dois pontos. */
    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    /** Distância estimada pelas ruas entre duas paradas. */
    public static double streetKm(Stop from, Stop to) {
        return haversineKm(from.latitude(), from.longitude(), to.latitude(), to.longitude()) * URBAN_DETOUR_FACTOR;
    }

    /** Arredonda a 2 casas (formato da API). */
    public static double round2(double km) {
        return Math.round(km * 100) / 100.0;
    }
}
