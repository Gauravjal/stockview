package com.stockview.profile;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ProfileRepository extends MongoRepository<ProfileDocument, String> {
    Optional<ProfileDocument> findByUser(String user);
    List<ProfileDocument> findByUserNot(String user);
    void deleteByUser(String user);
}
