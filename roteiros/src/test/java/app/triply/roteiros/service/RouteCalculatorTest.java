package app.triply.roteiros.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import app.triply.roteiros.model.Leg;
import app.triply.roteiros.model.RouteSummary;
import app.triply.roteiros.model.Stop;
import app.triply.roteiros.model.TravelMode;

class RouteCalculatorTest {

    private final RouteCalculator calculator = new RouteCalculator();

    private static final Stop MASP = new Stop(-23.5614, -46.6559, 90);
    private static final Stop IBIRAPUERA = new Stop(-23.5874, -46.6576, 120);
    private static final Stop LIBERDADE = new Stop(-23.5558, -46.6339, 60);

    @Test
    void umaParadaNaoTemTrechos() {
        RouteSummary summary = calculator.summarize(List.of(MASP), TravelMode.A_PE);
        assertThat(summary.legs()).isEmpty();
        assertThat(summary.distanceKm()).isZero();
        assertThat(summary.travelMinutes()).isZero();
        assertThat(summary.visitMinutes()).isEqualTo(90);
        assertThat(summary.totalMinutes()).isEqualTo(90);
    }

    @Test
    void totaisSomamOsTrechos() {
        RouteSummary summary = calculator.summarize(List.of(MASP, IBIRAPUERA, LIBERDADE), TravelMode.A_PE);

        assertThat(summary.legs()).hasSize(2);
        double legsKm = summary.legs().stream().mapToDouble(Leg::distanceKm).sum();
        int legsMinutes = summary.legs().stream().mapToInt(Leg::minutes).sum();
        assertThat(summary.distanceKm()).isEqualTo(Distances.round2(legsKm));
        assertThat(summary.travelMinutes()).isEqualTo(legsMinutes);
        assertThat(summary.visitMinutes()).isEqualTo(270);
        assertThat(summary.totalMinutes()).isEqualTo(legsMinutes + 270);
    }

    @Test
    void trechoAPeMaspIbirapuera() {
        // 2,90 km em linha reta × 1,3 = 3,77 km; a 4,5 km/h dá 50 min.
        Leg leg = calculator.summarize(List.of(MASP, IBIRAPUERA), TravelMode.A_PE).legs().get(0);
        assertThat(leg.distanceKm()).isEqualTo(3.77);
        assertThat(leg.minutes()).isEqualTo(50);
    }

    @Test
    void acrescimosPorModo() {
        double km = Distances.streetKm(MASP, IBIRAPUERA);
        assertThat(minutes(TravelMode.BICICLETA)).isEqualTo((int) Math.round(km / 14 * 60));
        assertThat(minutes(TravelMode.TRANSPORTE_PUBLICO)).isEqualTo((int) Math.round(km / 18 * 60 + 6));
        assertThat(minutes(TravelMode.CARRO)).isEqualTo((int) Math.round(km / 22 * 60 + 3));
    }

    @Test
    void trechoMenorQue50MetrosValeZeroMinutosSemAcrescimo() {
        // ~33 m em linha reta × 1,3 ≈ 43 m: mesmo lugar.
        Stop pertinho = new Stop(-23.5614 + 0.0003, -46.6559, 30);
        for (TravelMode mode : TravelMode.values()) {
            RouteSummary summary = calculator.summarize(List.of(MASP, pertinho), mode);
            assertThat(summary.legs().get(0).minutes()).as(mode.name()).isZero();
            assertThat(summary.travelMinutes()).isZero();
            assertThat(summary.totalMinutes()).isEqualTo(120);
        }
    }

    @Test
    void mesmasCoordenadasValemZero() {
        RouteSummary summary = calculator.summarize(List.of(MASP, MASP), TravelMode.CARRO);
        assertThat(summary.legs().get(0)).isEqualTo(new Leg(0, 0));
    }

    private int minutes(TravelMode mode) {
        return calculator.summarize(List.of(MASP, IBIRAPUERA), mode).legs().get(0).minutes();
    }
}
