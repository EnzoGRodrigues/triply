package app.triply.roteiros.api;

import java.util.List;

import app.triply.roteiros.places.Place;

public record PlacesResponse(List<Place> results) {
}
