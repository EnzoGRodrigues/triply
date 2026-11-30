package app.triply.roteiros.api;

import java.util.List;

import app.triply.roteiros.route.Stop;
import app.triply.roteiros.route.TravelMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Corpo de /v1/route/summary e /v1/route/optimize. */
public record RouteRequest(
        @NotNull(message = "Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro.")
        TravelMode mode,

        @NotNull(message = "Envie de 1 a 25 paradas.")
        @Size(min = 1, max = 25, message = "Envie de 1 a 25 paradas.")
        List<@NotNull(message = "Parada inválida.") @Valid StopRequest> stops) {

    List<Stop> toStops() {
        return stops.stream().map(StopRequest::toStop).toList();
    }
}
