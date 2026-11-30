package app.triply.roteiros.route;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Modo de deslocamento entre as paradas. Velocidade média em km/h e acréscimo fixo por
 * trecho (espera do transporte público, estacionar o carro). Valores no README.
 */
public enum TravelMode {
    A_PE("a_pe", 4.5, 0),
    BICICLETA("bicicleta", 14, 0),
    TRANSPORTE_PUBLICO("transporte_publico", 18, 6),
    CARRO("carro", 22, 3);

    private final String apiValue;
    private final double speedKmh;
    private final int extraMinutesPerLeg;

    TravelMode(String apiValue, double speedKmh, int extraMinutesPerLeg) {
        this.apiValue = apiValue;
        this.speedKmh = speedKmh;
        this.extraMinutesPerLeg = extraMinutesPerLeg;
    }

    @JsonValue
    public String apiValue() {
        return apiValue;
    }

    public double speedKmh() {
        return speedKmh;
    }

    public int extraMinutesPerLeg() {
        return extraMinutesPerLeg;
    }

    /** Valor desconhecido lança exceção: o tratador de erros transforma em 400 no campo "mode". */
    @JsonCreator
    public static TravelMode fromApi(String value) {
        for (TravelMode mode : values()) {
            if (mode.apiValue.equals(value)) return mode;
        }
        throw new IllegalArgumentException("Modo inválido: " + value);
    }
}
