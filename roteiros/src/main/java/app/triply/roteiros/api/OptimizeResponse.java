package app.triply.roteiros.api;

import java.util.List;

import app.triply.roteiros.route.RouteSummary;

/** Nova ordem (índices da lista recebida) e o resumo já nessa ordem. */
public record OptimizeResponse(List<Integer> order, RouteSummary summary) {
}
