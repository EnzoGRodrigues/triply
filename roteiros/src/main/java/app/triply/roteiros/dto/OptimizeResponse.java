package app.triply.roteiros.dto;

import java.util.List;

import app.triply.roteiros.model.RouteSummary;

/** Nova ordem (índices da lista recebida) e o resumo já nessa ordem. */
public record OptimizeResponse(List<Integer> order, RouteSummary summary) {
}
