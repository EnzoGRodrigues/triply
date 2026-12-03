package app.triply.roteiros.dto;

import app.triply.roteiros.model.Stop;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Parada recebida no corpo. Wrappers (Double/Integer) para que campo ausente vire erro, e não 0. */
public record StopRequest(
        @NotNull(message = "Informe a latitude.")
        @DecimalMin(value = "-90", message = "Latitude deve estar entre -90 e 90.")
        @DecimalMax(value = "90", message = "Latitude deve estar entre -90 e 90.")
        Double latitude,

        @NotNull(message = "Informe a longitude.")
        @DecimalMin(value = "-180", message = "Longitude deve estar entre -180 e 180.")
        @DecimalMax(value = "180", message = "Longitude deve estar entre -180 e 180.")
        Double longitude,

        @NotNull(message = "Informe a duração em minutos.")
        @Min(value = 0, message = "A duração deve estar entre 0 e 720 minutos.")
        @Max(value = 720, message = "A duração deve estar entre 0 e 720 minutos.")
        Integer durationMinutes) {

    Stop toStop() {
        return new Stop(latitude, longitude, durationMinutes);
    }
}
