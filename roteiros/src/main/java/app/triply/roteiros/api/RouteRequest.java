package app.triply.roteiros.api;

import java.util.List;

import app.triply.roteiros.route.Stop;
import app.triply.roteiros.route.TravelMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Corpo de /v1/route/summary e /v1/route/optimize. */
public record RouteRequest(
        @NotNull(message = MODE_MESSAGE)
        TravelMode mode,

        @NotNull(message = STOPS_MESSAGE)
        @Size(min = 1, max = 25, message = STOPS_MESSAGE)
        List<@NotNull(message = "Parada inválida.") @Valid StopRequest> stops) {

    /** Também usadas pelo ApiExceptionHandler quando o JSON nem chega à Bean Validation. */
    public static final String MODE_MESSAGE = "Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro.";
    public static final String STOPS_MESSAGE = "Envie de 1 a 25 paradas.";

    List<Stop> toStops() {
        return stops.stream().map(StopRequest::toStop).toList();
    }
}
