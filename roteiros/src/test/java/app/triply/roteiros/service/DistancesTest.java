package app.triply.roteiros.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

import app.triply.roteiros.model.Stop;

class DistancesTest {

    @Test
    void haversineMaspAteIbirapuera() {
        double km = Distances.haversineKm(-23.5614, -46.6559, -23.5874, -46.6576);
        assertThat(km).isCloseTo(2.9, within(0.05));
    }

    @Test
    void mesmoPontoDaZero() {
        assertThat(Distances.haversineKm(-23.5, -46.6, -23.5, -46.6)).isZero();
    }

    @Test
    void distanciaPelasRuasAplicaFatorDeDesvio() {
        Stop a = new Stop(-23.5614, -46.6559, 0);
        Stop b = new Stop(-23.5874, -46.6576, 0);
        double straight = Distances.haversineKm(-23.5614, -46.6559, -23.5874, -46.6576);
        assertThat(Distances.streetKm(a, b)).isCloseTo(straight * 1.3, within(1e-9));
    }

    @Test
    void arredondaEmDuasCasas() {
        assertThat(Distances.round2(3.76549)).isEqualTo(3.77);
        assertThat(Distances.round2(0.004)).isEqualTo(0.0);
    }
}
