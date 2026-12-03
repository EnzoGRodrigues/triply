package app.triply.roteiros.dto;

import java.util.List;

import app.triply.roteiros.model.Place;

public record PlacesResponse(List<Place> results) {
}
