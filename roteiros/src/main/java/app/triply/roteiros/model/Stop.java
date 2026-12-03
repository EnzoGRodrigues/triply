package app.triply.roteiros.model;

/** Parada do roteiro: coordenadas e quanto tempo se fica nela. */
public record Stop(double latitude, double longitude, int durationMinutes) {
}
