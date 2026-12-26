package com.stockview.user;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;
import java.util.List;

public record UserResponse(
        @JsonProperty("_id") String id,
        String username,
        String email,
        String avatar,
        List<UserDocument.StockEntry> stocks,
        Instant date) {
    public static UserResponse from(UserDocument user) {
        return new UserResponse(
                user.getId(), user.getUsername(), user.getEmail(), user.getAvatar(),
                user.getStocks(), user.getDate());
    }
}
