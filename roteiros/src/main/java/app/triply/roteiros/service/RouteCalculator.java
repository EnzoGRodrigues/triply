package app.triply.roteiros.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import app.triply.roteiros.model.Leg;
import app.triply.roteiros.model.RouteSummary;
import app.triply.roteiros.model.Stop;
import app.triply.roteiros.model.TravelMode;

/**
 * Calcula trechos e totais de um percurso, na ordem recebida.
 * Minutos do trecho = arredonda(distância / velocidade × 60 + acréscimo fixo do modo).
 * Trecho mais curto que {@link #SAME_PLACE_KM} é o "mesmo lugar": 0 minutos, sem acréscimo.
 */
@Component
public class RouteCalculator {

    /** Abaixo disso (50 m) as duas paradas são tratadas como o mesmo lugar. */
    public static final double SAME_PLACE_KM = 0.05;

    public RouteSummary summarize(List<Stop> stops, TravelMode mode) {
        List<Leg> legs = new ArrayList<>();
        double distanceKm = 0;
        int travelMinutes = 0;
        for (int i = 0; i + 1 < stops.size(); i++) {
            Leg leg = leg(stops.get(i), stops.get(i + 1), mode);
            legs.add(leg);
            distanceKm += leg.distanceKm();
            travelMinutes += leg.minutes();
        }
        int visitMinutes = stops.stream().mapToInt(Stop::durationMinutes).sum();
        return new RouteSummary(
                List.copyOf(legs),
                Distances.round2(distanceKm),
                travelMinutes,
                visitMinutes,
                travelMinutes + visitMinutes);
    }

    Leg leg(Stop from, Stop to, TravelMode mode) {
        double km = Distances.streetKm(from, to);
        if (km < SAME_PLACE_KM) return new Leg(Distances.round2(km), 0);
        int minutes = (int) Math.round(km / mode.speedKmh() * 60 + mode.extraMinutesPerLeg());
        return new Leg(Distances.round2(km), minutes);
    }
}
